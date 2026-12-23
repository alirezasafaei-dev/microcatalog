import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, count, desc, eq, gt, ne, sql } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { DatabaseService } from '../../shared/database/database.service';
import {
  plans,
  merchantSubscriptions,
  invoices,
  products,
  merchantMembers,
  merchantInvites,
  mediaObjects,
} from '../../shared/database/schema';
import { PaymentService } from '../../shared/services/payment/payment.service';
import { ErrorCode } from '../../shared/enums/error-codes.enum';
import {
  DEFAULT_PLAN_CODE,
  isPaidPlan,
  normalizePlanCode,
  PLANS,
  type PlanCode,
} from './plans.config';

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly paymentService: PaymentService,
    private readonly configService: ConfigService,
  ) {}

  private getLaunchOffer() {
    const configured = this.configService.get<string>('DOKANLINK_FREE_LAUNCH_UNTIL');
    if (!configured) return null;
    const end = new Date(configured);
    if (!Number.isFinite(end.getTime()) || end.toISOString() !== configured) {
      throw new Error('Invalid DOKANLINK_FREE_LAUNCH_UNTIL; use an ISO UTC timestamp');
    }
    if (end.getTime() <= Date.now()) return null;
    return {
      code: 'launch',
      name: 'دورهٔ آغاز فعالیت',
      priceMonthlyToman: 0,
      productLimit: 20,
      storageLimitMb: 50,
      teamLimit: 1,
      description: 'تمام امکانات فعلی فروشگاه تا پایان دوره رایگان است؛ حداکثر ۲۰ محصول.',
      formattedPrice: 'رایگان',
      launchEndsAt: end.toISOString(),
    };
  }

  async listPublicPlans() {
    const launch = this.getLaunchOffer();
    if (launch) return [launch];
    const db = this.databaseService.getDb();
    const rows = await db
      .select()
      .from(plans)
      .where(eq(plans.isActive, 1))
      .orderBy(plans.sortOrder);

    return rows.map((plan) => ({
      code: plan.code,
      name: plan.name,
      priceMonthlyToman: plan.priceMonthlyToman,
      productLimit: plan.productLimit,
      storageLimitMb: plan.storageLimitMb,
      description: PLANS[normalizePlanCode(plan.code)]?.description ?? '',
      formattedPrice: plan.priceMonthlyToman === 0 ? 'رایگان' : `${plan.priceMonthlyToman}`,
    }));
  }

  async getActiveSubscription(
    merchantId: string,
    db: Pick<DatabaseService['db'], 'select'> = this.databaseService.getDb(),
  ) {
    const now = new Date();

    const rows = await db
      .select({
        subscription: merchantSubscriptions,
        plan: plans,
      })
      .from(merchantSubscriptions)
      .innerJoin(plans, eq(merchantSubscriptions.planId, plans.id))
      .where(
        and(
          eq(merchantSubscriptions.merchantId, merchantId),
          eq(merchantSubscriptions.status, 'ACTIVE'),
          gt(merchantSubscriptions.currentPeriodEnd, now),
        ),
      )
      .orderBy(desc(merchantSubscriptions.createdAt))
      .limit(1);

    return rows[0] ?? null;
  }

  async ensureFreeSubscription(merchantId: string): Promise<void> {
    const existing = await this.getActiveSubscription(merchantId);
    if (existing) return;

    const db = this.databaseService.getDb();
    const freePlan = await db.select().from(plans).where(eq(plans.code, 'free')).limit(1);
    if (freePlan.length === 0) return;

    const now = new Date();
    const farFuture = new Date(now);
    farFuture.setFullYear(farFuture.getFullYear() + 100);

    await db.insert(merchantSubscriptions).values({
      merchantId,
      planId: freePlan[0].id,
      status: 'ACTIVE',
      currentPeriodStart: now,
      currentPeriodEnd: farFuture,
    });
  }

  async getBillingCurrent(merchantId: string) {
    const db = this.databaseService.getDb();
    const launch = this.getLaunchOffer();
    const active = await this.getActiveSubscription(merchantId);
    const plan = launch ?? active?.plan;

    const [productCountRow] = await db
      .select({ total: count() })
      .from(products)
      .where(eq(products.merchantId, merchantId));

    const invoiceRows = await db
      .select({
        id: invoices.id,
        amountToman: invoices.amountToman,
        status: invoices.status,
        provider: invoices.provider,
        paidAt: invoices.paidAt,
        createdAt: invoices.createdAt,
        planCode: plans.code,
        planName: plans.name,
      })
      .from(invoices)
      .innerJoin(plans, eq(invoices.planId, plans.id))
      .where(eq(invoices.merchantId, merchantId))
      .orderBy(desc(invoices.createdAt))
      .limit(20);

    const productCount = productCountRow?.total ?? 0;
    const productLimit = plan ? plan.productLimit : PLANS.free.productLimit;

    return {
      plan: plan
        ? {
            code: plan.code,
            name: plan.name,
            priceMonthlyToman: plan.priceMonthlyToman,
            productLimit: plan.productLimit,
            storageLimitMb: plan.storageLimitMb,
          }
        : {
            code: DEFAULT_PLAN_CODE,
            name: PLANS.free.name,
            priceMonthlyToman: 0,
            productLimit: PLANS.free.productLimit,
            storageLimitMb: PLANS.free.storageLimitMb,
          },
      subscription: launch
        ? {
            status: 'ACTIVE',
            currentPeriodStart: new Date(
              Date.parse(launch.launchEndsAt) - 30 * 86400000,
            ).toISOString(),
            currentPeriodEnd: launch.launchEndsAt,
          }
        : active
          ? {
              status: active.subscription.status,
              currentPeriodStart: active.subscription.currentPeriodStart.toISOString(),
              currentPeriodEnd: active.subscription.currentPeriodEnd.toISOString(),
            }
          : null,
      usage: {
        productCount,
        productLimit,
        productsRemaining: productLimit === null ? null : Math.max(0, productLimit - productCount),
      },
      invoices: invoiceRows.map((row) => ({
        id: row.id,
        amountToman: row.amountToman,
        status: row.status,
        provider: row.provider,
        planCode: row.planCode,
        planName: row.planName,
        paidAt: row.paidAt?.toISOString() ?? null,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }

  async assertCanAddTeamMember(merchantId: string): Promise<void> {
    const active = await this.getActiveSubscription(merchantId);
    const planCode = normalizePlanCode(active?.plan.code);
    const teamLimit =
      active?.plan.teamLimit ?? PLANS[planCode]?.teamLimit ?? PLANS.free.teamLimit ?? 1;

    if (teamLimit === null) return;

    const db = this.databaseService.getDb();
    const [memberCount] = await db
      .select({ total: count() })
      .from(merchantMembers)
      .where(eq(merchantMembers.merchantId, merchantId));

    const [pendingCount] = await db
      .select({ total: count() })
      .from(merchantInvites)
      .where(
        and(
          eq(merchantInvites.merchantId, merchantId),
          eq(merchantInvites.status, 'pending'),
          gt(merchantInvites.expiresAt, new Date()),
        ),
      );

    const used = (memberCount?.total ?? 0) + (pendingCount?.total ?? 0);
    if (used >= teamLimit) {
      throw new ConflictException({
        code: ErrorCode.BUSINESS_RULE_VIOLATION,
        message: `Team limit reached (${teamLimit} members). Upgrade your plan.`,
      });
    }
  }

  async assertCanUseCustomDomain(merchantId: string): Promise<void> {
    const active = await this.getActiveSubscription(merchantId);
    const planCode = normalizePlanCode(active?.plan.code);
    if (planCode !== 'pro') {
      throw new BadRequestException({
        code: ErrorCode.BUSINESS_RULE_VIOLATION,
        message: 'Custom domains require Pro plan or higher',
      });
    }
  }

  async assertCanCreateProduct(
    merchantId: string,
    db: Pick<DatabaseService['db'], 'select'> = this.databaseService.getDb(),
  ): Promise<void> {
    const launch = this.getLaunchOffer();
    const active = launch ? null : await this.getActiveSubscription(merchantId, db);
    const productLimit = launch
      ? launch.productLimit
      : active
        ? active.plan.productLimit
        : PLANS.free.productLimit;
    if (productLimit === null) return;
    const [row] = await db
      .select({ total: count() })
      .from(products)
      .where(eq(products.merchantId, merchantId));

    if ((row?.total ?? 0) >= productLimit) {
      throw new BadRequestException({
        code: ErrorCode.PLAN_LIMIT_EXCEEDED,
        message: `سقف ${productLimit} محصول این فروشگاه تکمیل شده است. برای افزایش ظرفیت با پشتیبانی تماس بگیرید.`,
        details: { limit: productLimit, current: row?.total ?? 0 },
      });
    }
  }

  async assertCanUploadMedia(
    merchantId: string,
    bytes: number,
    db: Pick<DatabaseService['db'], 'select'>,
  ): Promise<void> {
    const launch = this.getLaunchOffer();
    const active = launch ? null : await this.getActiveSubscription(merchantId, db);
    const mb = launch?.storageLimitMb ?? active?.plan.storageLimitMb ?? PLANS.free.storageLimitMb;
    const [usage] = await db
      .select({ total: sql<string>`coalesce(sum(${mediaObjects.sizeBytes}), 0)::bigint` })
      .from(mediaObjects)
      .where(and(eq(mediaObjects.merchantId, merchantId), ne(mediaObjects.status, 'deleted')));
    if (Number(usage.total) + bytes > mb * 1024 * 1024) {
      throw new BadRequestException({
        code: ErrorCode.PLAN_LIMIT_EXCEEDED,
        message: 'فضای تصاویر این فروشگاه تکمیل شده است. ابتدا تصاویر غیرضروری را حذف کنید.',
      });
    }
    if (this.configService.get('DOKANLINK_PUBLIC_SIGNUP') === 'true') {
      const ceiling = Number(this.configService.get('DOKANLINK_UPLOAD_TOTAL_MB', '4096'));
      if (!Number.isSafeInteger(ceiling) || ceiling < 50 || ceiling > 32768) {
        throw new ServiceUnavailableException('بارگذاری تصویر موقتاً در دسترس نیست.');
      }
      const [all] = await db
        .select({ total: sql<string>`coalesce(sum(${mediaObjects.sizeBytes}), 0)::bigint` })
        .from(mediaObjects)
        .where(ne(mediaObjects.status, 'deleted'));
      if (Number(all.total) + bytes > ceiling * 1024 * 1024) {
        throw new ServiceUnavailableException('ظرفیت بارگذاری تصاویر موقتاً تکمیل شده است.');
      }
    }
  }
  private requireCheckoutEnabled() {
    if (this.getLaunchOffer() || this.configService.get('BILLING_CHECKOUT_ENABLED') === 'false') {
      throw new ServiceUnavailableException('Online payments are unavailable');
    }
  }

  async createCheckout(merchantId: string, planCodeInput: string, providerInput?: string) {
    this.requireCheckoutEnabled();
    const planCode = normalizePlanCode(planCodeInput);

    if (!isPaidPlan(planCode)) {
      throw new BadRequestException({
        code: ErrorCode.VALIDATION_ERROR,
        message: 'Cannot checkout a free plan',
      });
    }

    const db = this.databaseService.getDb();
    const planRow = await db.select().from(plans).where(eq(plans.code, planCode)).limit(1);

    if (planRow.length === 0) {
      throw new NotFoundException({
        code: ErrorCode.NOT_FOUND,
        message: 'Plan not found',
      });
    }

    const active = await this.getActiveSubscription(merchantId);
    if (active?.plan.code === planCode) {
      throw new ConflictException({
        code: ErrorCode.CONFLICT,
        message: 'Already subscribed to this plan',
      });
    }

    const provider = this.paymentService.resolveProvider(providerInput);
    const planConfig = PLANS[planCode];
    const callbackRef = randomUUID().replace(/-/g, '');

    const [invoice] = await db
      .insert(invoices)
      .values({
        merchantId,
        planId: planRow[0].id,
        amountToman: planConfig.priceMonthlyToman,
        status: 'PENDING',
        provider,
        callbackRef,
      })
      .returning();

    const checkout = await this.paymentService.createCheckout({
      provider,
      orderId: invoice.id,
      callbackRef,
      amountToman: planConfig.priceMonthlyToman,
      description: `MicroCatalog ${planConfig.name} — ${invoice.id}`,
    });

    await db
      .update(invoices)
      .set({
        providerRef: checkout.providerRef,
        callbackRef: checkout.callbackRef,
        updatedAt: sql`now()`,
      })
      .where(eq(invoices.id, invoice.id));

    this.logger.log(`Checkout created for merchant ${merchantId}, plan ${planCode}`);

    return {
      invoiceId: invoice.id,
      status: 'PENDING',
      provider,
      redirectUrl: checkout.redirectUrl,
    };
  }

  async handleCallback(query: Record<string, string | undefined>) {
    this.requireCheckoutEnabled();
    const provider = this.paymentService.resolveProvider(query.provider ?? 'MOCK');
    const callbackRef = (query.callbackRef ?? '').trim();
    const providerRef = (query.Authority ?? query.providerRef ?? '').trim();
    const callbackStatus = (query.Status ?? query.status ?? '').trim();

    if (!callbackRef) {
      throw new BadRequestException({
        code: ErrorCode.VALIDATION_ERROR,
        message: 'Invalid callback reference',
      });
    }

    const db = this.databaseService.getDb();
    const invoiceRows = await db
      .select({
        invoice: invoices,
        plan: plans,
      })
      .from(invoices)
      .innerJoin(plans, eq(invoices.planId, plans.id))
      .where(eq(invoices.callbackRef, callbackRef))
      .limit(1);

    if (invoiceRows.length === 0) {
      throw new NotFoundException({
        code: ErrorCode.NOT_FOUND,
        message: 'Invoice not found',
      });
    }

    const { invoice, plan } = invoiceRows[0];

    if (invoice.status === 'PAID') {
      return { status: 'success', invoiceId: invoice.id, alreadyPaid: true };
    }

    if (invoice.status !== 'PENDING') {
      return { status: 'failed', invoiceId: invoice.id };
    }

    const verification = await this.paymentService.verifyCheckout({
      provider,
      providerRef: providerRef || invoice.providerRef || `NOREF-${invoice.id}`,
      amountToman: invoice.amountToman,
      callbackStatus,
    });

    if (!verification.paid) {
      await db
        .update(invoices)
        .set({ status: 'FAILED', updatedAt: sql`now()` })
        .where(eq(invoices.id, invoice.id));
      return { status: 'failed', invoiceId: invoice.id };
    }

    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setMonth(periodEnd.getMonth() + 1);

    await db
      .update(invoices)
      .set({ status: 'PAID', paidAt: now, updatedAt: sql`now()` })
      .where(eq(invoices.id, invoice.id));

    const active = await this.getActiveSubscription(invoice.merchantId);
    if (active) {
      await db
        .update(merchantSubscriptions)
        .set({ status: 'CANCELED', updatedAt: sql`now()` })
        .where(eq(merchantSubscriptions.id, active.subscription.id));
    }

    const [subscription] = await db
      .insert(merchantSubscriptions)
      .values({
        merchantId: invoice.merchantId,
        planId: plan.id,
        status: 'ACTIVE',
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
      })
      .returning();

    await db
      .update(invoices)
      .set({ subscriptionId: subscription.id, updatedAt: sql`now()` })
      .where(eq(invoices.id, invoice.id));

    this.logger.log(
      `Payment confirmed for merchant ${invoice.merchantId}, plan ${plan.code as PlanCode}`,
    );

    return { status: 'success', invoiceId: invoice.id, planCode: plan.code };
  }

  getFrontendBillingUrl(status: 'success' | 'failed'): string {
    const frontend =
      this.configService.get<string>('CORS_ORIGIN') ||
      this.configService.get<string>('FRONTEND_URL') ||
      'http://localhost:3001';
    return `${frontend}/admin/settings/billing?status=${status}`;
  }
}
