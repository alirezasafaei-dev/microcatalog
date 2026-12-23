import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { and, count, desc, eq, gt, ilike, or, sql } from 'drizzle-orm';
import { DatabaseService } from '../../shared/database/database.service';
import {
  merchants,
  users,
  merchantMembers,
  merchantSubscriptions,
  plans,
  invoices,
  products,
  auditEvents,
  sessions,
} from '../../shared/database/schema';
import { AuditService, AuditEventType, EntityType } from '../../shared/services/audit.service';
import { AuthService } from '../auth/auth.service';
import { PasswordUtil } from '../../shared/utils/password.util';
import { randomBytes } from 'crypto';
import { ErrorCode } from '../../shared/enums/error-codes.enum';

export type PlatformActor = { userId: string; merchantId: string };

@Injectable()
export class PlatformService {
  private readonly logger = new Logger(PlatformService.name);
  private readonly SESSION_EXPIRY_HOURS = 24;
  private readonly SESSION_TOKEN_LENGTH = 64;

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly auditService: AuditService,
    private readonly authService: AuthService,
  ) {}

  async getOverview() {
    const db = this.databaseService.getDb();
    const now = new Date();

    const [merchantStats] = await db
      .select({
        total: count(),
        active: sql<number>`count(*) filter (where ${merchants.status} = 'active')::int`,
        suspended: sql<number>`count(*) filter (where ${merchants.status} = 'suspended')::int`,
      })
      .from(merchants);

    const activeSubs = await db
      .select({
        planCode: plans.code,
        planName: plans.name,
        price: plans.priceMonthlyToman,
        total: count(),
      })
      .from(merchantSubscriptions)
      .innerJoin(plans, eq(merchantSubscriptions.planId, plans.id))
      .where(
        and(
          eq(merchantSubscriptions.status, 'ACTIVE'),
          gt(merchantSubscriptions.currentPeriodEnd, now),
        ),
      )
      .groupBy(plans.code, plans.name, plans.priceMonthlyToman);

    const mrrToman = activeSubs.reduce(
      (acc, row) => acc + row.price * Number(row.total),
      0,
    );

    const [paidInvoices30d] = await db
      .select({
        total: sql<number>`coalesce(sum(${invoices.amountToman}), 0)::int`,
        count: count(),
      })
      .from(invoices)
      .where(
        and(
          eq(invoices.status, 'PAID'),
          sql`${invoices.paidAt} >= now() - interval '30 days'`,
        ),
      );

    const recentAudit = await db
      .select()
      .from(auditEvents)
      .orderBy(desc(auditEvents.createdAt))
      .limit(10);

    return {
      merchants: {
        total: merchantStats?.total ?? 0,
        active: merchantStats?.active ?? 0,
        suspended: merchantStats?.suspended ?? 0,
      },
      revenue: {
        mrrToman,
        paidLast30dToman: paidInvoices30d?.total ?? 0,
        paidInvoicesLast30d: paidInvoices30d?.count ?? 0,
        subscriptionsByPlan: activeSubs.map((row) => ({
          planCode: row.planCode,
          planName: row.planName,
          count: Number(row.total),
          priceMonthlyToman: row.price,
        })),
      },
      recentAudit: recentAudit.map((e) => ({
        id: e.id,
        eventType: e.eventType,
        actorType: e.actorType,
        entityType: e.entityType,
        entityId: e.entityId,
        createdAt: e.createdAt.toISOString(),
        payload: e.payloadJson,
      })),
    };
  }

  async listMerchants(query: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    planCode?: string;
  }) {
    const db = this.databaseService.getDb();
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const offset = (page - 1) * limit;

    const conditions = [];
    if (query.status === 'active' || query.status === 'suspended') {
      conditions.push(eq(merchants.status, query.status));
    }
    if (query.search?.trim()) {
      const term = `%${query.search.trim()}%`;
      conditions.push(
        or(
          ilike(merchants.displayName, term),
          ilike(merchants.slug, term),
          ilike(merchants.phone, term),
        ),
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [totalRow] = await db.select({ total: count() }).from(merchants).where(whereClause);

    const rows = await db
      .select({
        id: merchants.id,
        displayName: merchants.displayName,
        slug: merchants.slug,
        phone: merchants.phone,
        status: merchants.status,
        isActive: merchants.isActive,
        createdAt: merchants.createdAt,
        onboardingCompletedAt: merchants.onboardingCompletedAt,
        planCode: plans.code,
        planName: plans.name,
        subscriptionStatus: merchantSubscriptions.status,
        periodEnd: merchantSubscriptions.currentPeriodEnd,
        ownerPhone: users.phone,
        productCount: sql<number>`(
          select count(*)::int from ${products}
          where ${products.merchantId} = ${merchants.id}
        )`,
      })
      .from(merchants)
      .leftJoin(
        merchantSubscriptions,
        and(
          eq(merchantSubscriptions.merchantId, merchants.id),
          eq(merchantSubscriptions.status, 'ACTIVE'),
          gt(merchantSubscriptions.currentPeriodEnd, new Date()),
        ),
      )
      .leftJoin(plans, eq(merchantSubscriptions.planId, plans.id))
      .leftJoin(
        merchantMembers,
        and(eq(merchantMembers.merchantId, merchants.id), eq(merchantMembers.role, 'owner')),
      )
      .leftJoin(users, eq(merchantMembers.userId, users.id))
      .where(whereClause)
      .orderBy(desc(merchants.createdAt))
      .limit(limit)
      .offset(offset);

    let items = rows.map((r) => ({
      id: r.id,
      displayName: r.displayName,
      slug: r.slug,
      phone: r.phone,
      status: r.status,
      isActive: r.isActive,
      createdAt: r.createdAt.toISOString(),
      onboardingCompleted: Boolean(r.onboardingCompletedAt),
      planCode: r.planCode ?? 'free',
      planName: r.planName ?? 'رایگان',
      subscriptionStatus: r.subscriptionStatus ?? null,
      periodEnd: r.periodEnd?.toISOString() ?? null,
      ownerPhone: r.ownerPhone ?? null,
      productCount: r.productCount ?? 0,
    }));

    if (query.planCode) {
      items = items.filter((i) => i.planCode === query.planCode);
    }

    return {
      items,
      meta: {
        page,
        limit,
        total: totalRow?.total ?? 0,
        totalPages: Math.ceil((totalRow?.total ?? 0) / limit),
      },
    };
  }

  async getMerchantDetail(merchantId: string) {
    const db = this.databaseService.getDb();
    const merchantRows = await db
      .select()
      .from(merchants)
      .where(eq(merchants.id, merchantId))
      .limit(1);

    if (merchantRows.length === 0) {
      throw new NotFoundException({ code: ErrorCode.NOT_FOUND, message: 'Merchant not found' });
    }

    const merchant = merchantRows[0];
    const activeSub = await this.getActiveSubscriptionRow(merchantId);

    const [productCount] = await db
      .select({ total: count() })
      .from(products)
      .where(eq(products.merchantId, merchantId));

    const invoiceRows = await db
      .select({
        id: invoices.id,
        amountToman: invoices.amountToman,
        status: invoices.status,
        paidAt: invoices.paidAt,
        createdAt: invoices.createdAt,
        planCode: plans.code,
      })
      .from(invoices)
      .innerJoin(plans, eq(invoices.planId, plans.id))
      .where(eq(invoices.merchantId, merchantId))
      .orderBy(desc(invoices.createdAt))
      .limit(10);

    const owners = await db
      .select({
        userId: users.id,
        phone: users.phone,
        role: merchantMembers.role,
        platformRole: users.platformRole,
      })
      .from(merchantMembers)
      .innerJoin(users, eq(merchantMembers.userId, users.id))
      .where(eq(merchantMembers.merchantId, merchantId));

    return {
      merchant: {
        id: merchant.id,
        displayName: merchant.displayName,
        slug: merchant.slug,
        phone: merchant.phone,
        bio: merchant.bio,
        status: merchant.status,
        isActive: merchant.isActive,
        createdAt: merchant.createdAt.toISOString(),
        onboardingCompleted: Boolean(merchant.onboardingCompletedAt),
      },
      subscription: activeSub,
      stats: { productCount: productCount?.total ?? 0 },
      members: owners,
      invoices: invoiceRows.map((inv) => ({
        id: inv.id,
        amountToman: inv.amountToman,
        status: inv.status,
        planCode: inv.planCode,
        paidAt: inv.paidAt?.toISOString() ?? null,
        createdAt: inv.createdAt.toISOString(),
      })),
    };
  }

  async updateMerchantStatus(
    merchantId: string,
    status: 'active' | 'suspended',
    actor: PlatformActor,
  ) {
    const db = this.databaseService.getDb();
    const existing = await db.select().from(merchants).where(eq(merchants.id, merchantId)).limit(1);

    if (existing.length === 0) {
      throw new NotFoundException({ code: ErrorCode.NOT_FOUND, message: 'Merchant not found' });
    }

    await db
      .update(merchants)
      .set({
        status,
        isActive: status === 'active',
        updatedAt: new Date(),
      })
      .where(eq(merchants.id, merchantId));

    await this.auditService.logEvent({
      actorId: actor.merchantId,
      actorType: 'platform',
      eventType:
        status === 'suspended'
          ? ('PLATFORM_MERCHANT_SUSPENDED' as AuditEventType)
          : ('PLATFORM_MERCHANT_ACTIVATED' as AuditEventType),
      entityType: EntityType.MERCHANT,
      entityId: merchantId,
      payload: { status, previousStatus: existing[0].status, actorUserId: actor.userId },
    });

    this.logger.log(`Platform merchant status updated to ${status}`);
    return { id: merchantId, status };
  }

  async impersonateMerchant(merchantId: string, actor: PlatformActor) {
    const db = this.databaseService.getDb();

    const ownerRows = await db
      .select({ userId: users.id, phone: users.phone })
      .from(merchantMembers)
      .innerJoin(users, eq(merchantMembers.userId, users.id))
      .where(and(eq(merchantMembers.merchantId, merchantId), eq(merchantMembers.role, 'owner')))
      .limit(1);

    if (ownerRows.length === 0) {
      throw new BadRequestException({
        code: ErrorCode.NOT_FOUND,
        message: 'Merchant owner not found',
      });
    }

    const owner = ownerRows[0];
    const sessionToken = randomBytes(this.SESSION_TOKEN_LENGTH).toString('hex');
    const tokenPrefix = sessionToken.substring(0, 16);
    const tokenHash = await PasswordUtil.hash(sessionToken);
    const expiresAt = new Date(Date.now() + this.SESSION_EXPIRY_HOURS * 60 * 60 * 1000);

    await db.insert(sessions).values({
      userId: owner.userId,
      merchantId,
      tokenPrefix,
      tokenHash,
      userAgent: 'platform-impersonation',
      expiresAt,
    });

    await this.auditService.logEvent({
      actorId: actor.merchantId,
      actorType: 'platform',
      eventType: 'PLATFORM_IMPERSONATION' as AuditEventType,
      entityType: EntityType.MERCHANT,
      entityId: merchantId,
      payload: { impersonatedUserId: owner.userId, actorUserId: actor.userId },
    });

    const session = await this.authService.getSessionFromToken(sessionToken);

    return {
      token: sessionToken,
      expiresAt: expiresAt.toISOString(),
      session,
    };
  }

  async listAuditEvents(query: { page?: number; limit?: number; eventType?: string }) {
    const db = this.databaseService.getDb();
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 50));
    const offset = (page - 1) * limit;

    const conditions = [];
    if (query.eventType) {
      conditions.push(eq(auditEvents.eventType, query.eventType));
    }
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [totalRow] = await db.select({ total: count() }).from(auditEvents).where(whereClause);

    const rows = await db
      .select()
      .from(auditEvents)
      .where(whereClause)
      .orderBy(desc(auditEvents.createdAt))
      .limit(limit)
      .offset(offset);

    return {
      items: rows.map((e) => ({
        id: e.id,
        actorId: e.actorId,
        actorType: e.actorType,
        eventType: e.eventType,
        entityType: e.entityType,
        entityId: e.entityId,
        payload: e.payloadJson,
        createdAt: e.createdAt.toISOString(),
      })),
      meta: {
        page,
        limit,
        total: totalRow?.total ?? 0,
        totalPages: Math.ceil((totalRow?.total ?? 0) / limit),
      },
    };
  }

  async getRevenueStats() {
    const db = this.databaseService.getDb();
    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const activeSubs = await db
      .select({
        planCode: plans.code,
        planName: plans.name,
        price: plans.priceMonthlyToman,
        total: count(),
      })
      .from(merchantSubscriptions)
      .innerJoin(plans, eq(merchantSubscriptions.planId, plans.id))
      .where(
        and(
          eq(merchantSubscriptions.status, 'ACTIVE'),
          gt(merchantSubscriptions.currentPeriodEnd, now),
        ),
      )
      .groupBy(plans.code, plans.name, plans.priceMonthlyToman);

    const mrrToman = activeSubs.reduce(
      (acc, row) => acc + row.price * Number(row.total),
      0,
    );

    const monthlyRevenue = await db
      .select({
        month: sql<string>`to_char(${invoices.paidAt}, 'YYYY-MM')`,
        total: sql<number>`coalesce(sum(${invoices.amountToman}), 0)::int`,
        count: count(),
      })
      .from(invoices)
      .where(and(eq(invoices.status, 'PAID'), sql`${invoices.paidAt} >= ${thirtyDaysAgo}`))
      .groupBy(sql`to_char(${invoices.paidAt}, 'YYYY-MM')`)
      .orderBy(sql`to_char(${invoices.paidAt}, 'YYYY-MM')`);

    const [canceledCount] = await db
      .select({ total: count() })
      .from(merchantSubscriptions)
      .where(
        and(
          eq(merchantSubscriptions.status, 'CANCELED'),
          sql`${merchantSubscriptions.updatedAt} >= ${thirtyDaysAgo}`,
        ),
      );

    const [activeCount] = await db
      .select({ total: count() })
      .from(merchantSubscriptions)
      .where(
        and(
          eq(merchantSubscriptions.status, 'ACTIVE'),
          gt(merchantSubscriptions.currentPeriodEnd, now),
        ),
      );

    const churnRate =
      activeCount?.total && activeCount.total > 0
        ? Number(((canceledCount?.total ?? 0) / activeCount.total) * 100).toFixed(1)
        : '0';

    return {
      mrrToman,
      activeSubscriptions: activeCount?.total ?? 0,
      churnRatePercent: churnRate,
      subscriptionsByPlan: activeSubs.map((r) => ({
        planCode: r.planCode,
        planName: r.planName,
        count: Number(r.total),
        revenueToman: r.price * Number(r.total),
      })),
      monthlyRevenue: monthlyRevenue.map((r) => ({
        month: r.month,
        totalToman: r.total,
        invoiceCount: Number(r.count),
      })),
    };
  }

  private async getActiveSubscriptionRow(merchantId: string) {
    const db = this.databaseService.getDb();
    const rows = await db
      .select({
        status: merchantSubscriptions.status,
        periodStart: merchantSubscriptions.currentPeriodStart,
        periodEnd: merchantSubscriptions.currentPeriodEnd,
        planCode: plans.code,
        planName: plans.name,
        priceMonthlyToman: plans.priceMonthlyToman,
      })
      .from(merchantSubscriptions)
      .innerJoin(plans, eq(merchantSubscriptions.planId, plans.id))
      .where(
        and(
          eq(merchantSubscriptions.merchantId, merchantId),
          eq(merchantSubscriptions.status, 'ACTIVE'),
          gt(merchantSubscriptions.currentPeriodEnd, new Date()),
        ),
      )
      .orderBy(desc(merchantSubscriptions.createdAt))
      .limit(1);

    if (rows.length === 0) return null;

    const r = rows[0];
    return {
      status: r.status,
      planCode: r.planCode,
      planName: r.planName,
      priceMonthlyToman: r.priceMonthlyToman,
      currentPeriodStart: r.periodStart.toISOString(),
      currentPeriodEnd: r.periodEnd.toISOString(),
    };
  }
}
