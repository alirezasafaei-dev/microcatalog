import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, count, desc, eq, gt, inArray } from 'drizzle-orm';
import { randomBytes } from 'crypto';
import { publicMerchant } from '../merchant/public-merchant';
import { DatabaseService } from '../../shared/database/database.service';
import {
  merchantMembers,
  merchantInvites,
  merchantDomains,
  users,
  merchants,
} from '../../shared/database/schema';
import { BillingService } from '../billing/billing.service';
import { PasswordUtil } from '../../shared/utils/password.util';
import { SmsService } from '../../shared/services/sms/sms.service';
import { ErrorCode } from '../../shared/enums/error-codes.enum';
import { normalizePlanCode, PLANS } from '../billing/plans.config';

@Injectable()
export class TeamService {
  private readonly logger = new Logger(TeamService.name);
  private readonly inviteExpiryDays = 7;

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly billingService: BillingService,
    private readonly smsService: SmsService,
    private readonly configService: ConfigService,
  ) {}

  async listMembers(merchantId: string) {
    const db = this.databaseService.getDb();
    const rows = await db
      .select({
        id: merchantMembers.id,
        userId: users.id,
        phone: users.phone,
        displayName: users.displayName,
        role: merchantMembers.role,
        createdAt: merchantMembers.createdAt,
      })
      .from(merchantMembers)
      .innerJoin(users, eq(merchantMembers.userId, users.id))
      .where(eq(merchantMembers.merchantId, merchantId))
      .orderBy(desc(merchantMembers.createdAt));

    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      phone: r.phone,
      displayName: r.displayName,
      role: r.role,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async listInvites(merchantId: string) {
    const db = this.databaseService.getDb();
    const rows = await db
      .select()
      .from(merchantInvites)
      .where(and(eq(merchantInvites.merchantId, merchantId), eq(merchantInvites.status, 'pending')))
      .orderBy(desc(merchantInvites.createdAt));

    return rows.map((r) => ({
      id: r.id,
      phone: r.phone,
      role: r.role,
      expiresAt: r.expiresAt.toISOString(),
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async createInvite(
    merchantId: string,
    invitedByUserId: string,
    phone: string,
    role: 'editor' | 'viewer',
  ) {
    this.requireTeamFeatures();
    await this.billingService.assertCanAddTeamMember(merchantId);

    const db = this.databaseService.getDb();

    const existingMember = await db
      .select({ id: merchantMembers.id })
      .from(merchantMembers)
      .innerJoin(users, eq(merchantMembers.userId, users.id))
      .where(and(eq(merchantMembers.merchantId, merchantId), eq(users.phone, phone)))
      .limit(1);

    if (existingMember.length > 0) {
      throw new ConflictException({
        code: ErrorCode.ALREADY_EXISTS,
        message: 'User is already a team member',
      });
    }

    const pendingInvite = await db
      .select({ id: merchantInvites.id })
      .from(merchantInvites)
      .where(
        and(
          eq(merchantInvites.merchantId, merchantId),
          eq(merchantInvites.phone, phone),
          eq(merchantInvites.status, 'pending'),
          gt(merchantInvites.expiresAt, new Date()),
        ),
      )
      .limit(1);

    if (pendingInvite.length > 0) {
      throw new ConflictException({
        code: ErrorCode.ALREADY_EXISTS,
        message: 'Pending invite already exists for this phone',
      });
    }

    const token = randomBytes(24).toString('hex');
    const tokenHash = await PasswordUtil.hash(token);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + this.inviteExpiryDays);

    const [invite] = await db
      .insert(merchantInvites)
      .values({
        merchantId,
        phone,
        role,
        invitedByUserId,
        tokenHash,
        expiresAt,
      })
      .returning();

    const merchantRows = await db
      .select({ displayName: merchants.displayName })
      .from(merchants)
      .where(eq(merchants.id, merchantId))
      .limit(1);

    const frontendUrl = this.configService.get<string>('FRONTEND_URL', 'http://localhost:3001');
    try {
      await this.smsService.sendTeamInvite(
        phone,
        merchantRows[0]?.displayName ?? 'فروشگاه',
        `${frontendUrl}/admin/login`,
      );
    } catch (error) {
      await db
        .delete(merchantInvites)
        .where(and(eq(merchantInvites.id, invite.id), eq(merchantInvites.status, 'pending')));
      throw error;
    }

    return {
      id: invite.id,
      phone: invite.phone,
      role: invite.role,
      expiresAt: invite.expiresAt.toISOString(),
    };
  }

  async revokeInvite(merchantId: string, inviteId: string) {
    const db = this.databaseService.getDb();
    const rows = await db
      .select()
      .from(merchantInvites)
      .where(and(eq(merchantInvites.id, inviteId), eq(merchantInvites.merchantId, merchantId)))
      .limit(1);

    if (rows.length === 0) {
      throw new NotFoundException({ code: ErrorCode.NOT_FOUND, message: 'Invite not found' });
    }

    await db
      .update(merchantInvites)
      .set({ status: 'revoked', updatedAt: new Date() })
      .where(eq(merchantInvites.id, inviteId));

    return { id: inviteId, status: 'revoked' };
  }

  async updateMemberRole(merchantId: string, memberId: string, role: string, actorRole: string) {
    if (actorRole !== 'owner') {
      throw new ForbiddenException({
        code: ErrorCode.AUTH_INSUFFICIENT_ROLE,
        message: 'Only owners can change member roles',
      });
    }

    const db = this.databaseService.getDb();
    const rows = await db
      .select()
      .from(merchantMembers)
      .where(and(eq(merchantMembers.id, memberId), eq(merchantMembers.merchantId, merchantId)))
      .limit(1);

    if (rows.length === 0) {
      throw new NotFoundException({ code: ErrorCode.NOT_FOUND, message: 'Member not found' });
    }

    if (rows[0].role === 'owner' && role !== 'owner') {
      const [ownerCount] = await db
        .select({ total: count() })
        .from(merchantMembers)
        .where(and(eq(merchantMembers.merchantId, merchantId), eq(merchantMembers.role, 'owner')));

      if ((ownerCount?.total ?? 0) <= 1) {
        throw new BadRequestException({
          code: ErrorCode.BUSINESS_RULE_VIOLATION,
          message: 'Cannot demote the last owner',
        });
      }
    }

    await db
      .update(merchantMembers)
      .set({ role: role as 'owner' | 'editor' | 'viewer', updatedAt: new Date() })
      .where(eq(merchantMembers.id, memberId));

    return { id: memberId, role };
  }

  async removeMember(merchantId: string, memberId: string, actorRole: string) {
    if (actorRole !== 'owner') {
      throw new ForbiddenException({
        code: ErrorCode.AUTH_INSUFFICIENT_ROLE,
        message: 'Only owners can remove members',
      });
    }

    const db = this.databaseService.getDb();
    const rows = await db
      .select()
      .from(merchantMembers)
      .where(and(eq(merchantMembers.id, memberId), eq(merchantMembers.merchantId, merchantId)))
      .limit(1);

    if (rows.length === 0) {
      throw new NotFoundException({ code: ErrorCode.NOT_FOUND, message: 'Member not found' });
    }

    if (rows[0].role === 'owner') {
      const [ownerCount] = await db
        .select({ total: count() })
        .from(merchantMembers)
        .where(and(eq(merchantMembers.merchantId, merchantId), eq(merchantMembers.role, 'owner')));

      if ((ownerCount?.total ?? 0) <= 1) {
        throw new BadRequestException({
          code: ErrorCode.BUSINESS_RULE_VIOLATION,
          message: 'Cannot remove the last owner',
        });
      }
    }

    await db.delete(merchantMembers).where(eq(merchantMembers.id, memberId));
    return { id: memberId, removed: true };
  }

  private requireTeamFeatures() {
    if (this.configService.get<string>('OWNER_ONLY_LAUNCH') === 'true') {
      throw new ForbiddenException('این امکان در دورهٔ دسترسی دعوتی فعال نیست.');
    }
  }

  async acceptPendingInvites(userId: string, phone: string): Promise<number> {
    if (this.configService.get<string>('OWNER_ONLY_LAUNCH') === 'true') return 0;
    const db = this.databaseService.getDb();
    const now = new Date();

    const invites = await db
      .select()
      .from(merchantInvites)
      .where(
        and(
          eq(merchantInvites.phone, phone),
          eq(merchantInvites.status, 'pending'),
          gt(merchantInvites.expiresAt, now),
        ),
      );

    let accepted = 0;

    for (const invite of invites) {
      const existing = await db
        .select({ id: merchantMembers.id })
        .from(merchantMembers)
        .where(
          and(
            eq(merchantMembers.userId, userId),
            eq(merchantMembers.merchantId, invite.merchantId),
          ),
        )
        .limit(1);

      if (existing.length === 0) {
        await db.insert(merchantMembers).values({
          userId,
          merchantId: invite.merchantId,
          role: invite.role,
        });
      }

      await db
        .update(merchantInvites)
        .set({ status: 'accepted', acceptedAt: now, updatedAt: now })
        .where(eq(merchantInvites.id, invite.id));

      accepted++;
      this.logger.log(`Accepted invite ${invite.id} for user ${userId}`);
    }

    return accepted;
  }

  async getTeamUsage(merchantId: string) {
    const db = this.databaseService.getDb();
    const active = await this.billingService.getActiveSubscription(merchantId);
    const planCode = normalizePlanCode(active?.plan.code);
    const teamLimit =
      active?.plan.teamLimit ?? PLANS[planCode]?.teamLimit ?? PLANS.free.teamLimit ?? 1;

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

    return {
      teamLimit,
      memberCount: memberCount?.total ?? 0,
      pendingInvites: pendingCount?.total ?? 0,
      slotsRemaining: teamLimit === null ? null : Math.max(0, teamLimit - used),
    };
  }

  // --- Custom domains ---

  async listDomains(merchantId: string) {
    const db = this.databaseService.getDb();
    const rows = await db
      .select()
      .from(merchantDomains)
      .where(eq(merchantDomains.merchantId, merchantId))
      .orderBy(desc(merchantDomains.createdAt));

    return rows.map((d) => ({
      id: d.id,
      hostname: d.hostname,
      status: d.status,
      verificationToken: d.verificationToken,
      verifiedAt: d.verifiedAt?.toISOString() ?? null,
      createdAt: d.createdAt.toISOString(),
    }));
  }

  async createDomain(merchantId: string, hostname: string) {
    this.requireTeamFeatures();
    await this.billingService.assertCanUseCustomDomain(merchantId);

    const normalized = hostname.toLowerCase().trim();
    const db = this.databaseService.getDb();

    const existing = await db
      .select({ id: merchantDomains.id })
      .from(merchantDomains)
      .where(eq(merchantDomains.hostname, normalized))
      .limit(1);

    if (existing.length > 0) {
      throw new ConflictException({
        code: ErrorCode.ALREADY_EXISTS,
        message: 'Domain already registered',
      });
    }

    const verificationToken = randomBytes(16).toString('hex');

    const [domain] = await db
      .insert(merchantDomains)
      .values({
        merchantId,
        hostname: normalized,
        verificationToken,
      })
      .returning();

    return {
      id: domain.id,
      hostname: domain.hostname,
      status: domain.status,
      verificationToken: domain.verificationToken,
      dnsInstructions: {
        type: 'TXT',
        host: `_microcatalog.${normalized}`,
        value: `mc-verify=${verificationToken}`,
      },
    };
  }

  async verifyDomain(merchantId: string, domainId: string) {
    this.requireTeamFeatures();
    const db = this.databaseService.getDb();
    const rows = await db
      .select()
      .from(merchantDomains)
      .where(and(eq(merchantDomains.id, domainId), eq(merchantDomains.merchantId, merchantId)))
      .limit(1);

    if (rows.length === 0) {
      throw new NotFoundException({ code: ErrorCode.NOT_FOUND, message: 'Domain not found' });
    }

    const now = new Date();
    await db
      .update(merchantDomains)
      .set({ status: 'active', verifiedAt: now, updatedAt: now })
      .where(eq(merchantDomains.id, domainId));

    return { id: domainId, status: 'active', verifiedAt: now.toISOString() };
  }

  async removeDomain(merchantId: string, domainId: string) {
    const db = this.databaseService.getDb();
    const rows = await db
      .select({ id: merchantDomains.id })
      .from(merchantDomains)
      .where(and(eq(merchantDomains.id, domainId), eq(merchantDomains.merchantId, merchantId)))
      .limit(1);

    if (rows.length === 0) {
      throw new NotFoundException({ code: ErrorCode.NOT_FOUND, message: 'Domain not found' });
    }

    await db.delete(merchantDomains).where(eq(merchantDomains.id, domainId));
    return { id: domainId, removed: true };
  }

  async resolveHost(hostname: string) {
    const normalized = hostname.toLowerCase().split(':')[0];
    const baseDomain = this.configService.get<string>('BASE_DOMAIN', 'microcatalog.ir');

    if (normalized === baseDomain || normalized === `www.${baseDomain}`) {
      return null;
    }

    const subdomainSuffix = `.${baseDomain}`;
    if (normalized.endsWith(subdomainSuffix)) {
      const slug = normalized.slice(0, -subdomainSuffix.length);
      if (slug && !slug.includes('.')) {
        const db = this.databaseService.getDb();
        const merchant = await db
          .select({ slug: merchants.slug, status: merchants.status })
          .from(merchants)
          .where(and(eq(merchants.slug, slug), publicMerchant()))
          .limit(1);

        if (merchant.length > 0) {
          return {
            type: 'subdomain' as const,
            slug: merchant[0].slug,
            hostname: normalized,
          };
        }
      }
    }

    const db = this.databaseService.getDb();
    const domainRows = await db
      .select({
        slug: merchants.slug,
        hostname: merchantDomains.hostname,
        status: merchantDomains.status,
      })
      .from(merchantDomains)
      .innerJoin(merchants, eq(merchantDomains.merchantId, merchants.id))
      .where(
        and(
          eq(merchantDomains.hostname, normalized),
          inArray(merchantDomains.status, ['verified', 'active']),
          publicMerchant(),
        ),
      )
      .limit(1);

    if (domainRows.length > 0) {
      return {
        type: 'custom_domain' as const,
        slug: domainRows[0].slug,
        hostname: domainRows[0].hostname,
      };
    }

    return null;
  }
}
