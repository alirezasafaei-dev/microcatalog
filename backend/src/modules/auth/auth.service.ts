import {
  Injectable,
  Logger,
  BadRequestException,
  UnauthorizedException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { eq, and, gt, isNull, desc } from 'drizzle-orm';
import { randomBytes, randomInt } from 'crypto';
import { DatabaseService } from '../../shared/database/database.service';
import {
  otpChallenges,
  sessions,
  merchants,
  merchantSettings,
  users,
  merchantMembers,
} from '../../shared/database/schema';
import { PasswordUtil } from '../../shared/utils/password.util';
import { ErrorCode } from '../../shared/enums/error-codes.enum';
import { SessionResponseDto } from './dto/session-response.dto';
import { SmsService } from '../../shared/services/sms/sms.service';
import { BillingService } from '../billing/billing.service';
import { TeamService } from '../team/team.service';
import type { Merchant } from '../../shared/database/schema/merchants.schema';
import type { User } from '../../shared/database/schema/users.schema';
import type { MerchantMember } from '../../shared/database/schema/membership.schema';

export interface SessionValidationResult {
  valid: boolean;
  revoked: boolean;
  merchantId: string;
  userId: string;
  user: User;
  merchant: Merchant;
  membership: MerchantMember;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly OTP_EXPIRY_MINUTES = 5;
  private readonly OTP_MAX_ATTEMPTS = 5;
  private readonly OTP_RESEND_COOLDOWN_SECONDS = 60;
  private readonly SESSION_EXPIRY_HOURS = 24;
  private readonly SESSION_TOKEN_LENGTH = 64;

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly configService: ConfigService,
    private readonly smsService: SmsService,
    private readonly billingService: BillingService,
    @Inject(forwardRef(() => TeamService))
    private readonly teamService: TeamService,
  ) {}

  private generateOtp(): string {
    return randomInt(100000, 999999).toString();
  }

  private generateSessionToken(): string {
    return randomBytes(this.SESSION_TOKEN_LENGTH).toString('hex');
  }

  private generateTokenPrefix(token: string): string {
    return token.substring(0, 16);
  }

  async getMerchantById(merchantId: string): Promise<Merchant | null> {
    const db = this.databaseService.getDb();
    const merchantList = await db
      .select()
      .from(merchants)
      .where(eq(merchants.id, merchantId))
      .limit(1);

    return merchantList.length > 0 ? merchantList[0] : null;
  }

  async requestOtp(phone: string): Promise<{ success: boolean; message: string }> {
    this.logger.log(`OTP request for phone: ${phone}`);

    const db = this.databaseService.getDb();
    const cooldownThreshold = new Date(Date.now() - this.OTP_RESEND_COOLDOWN_SECONDS * 1000);

    const recentChallenges = await db
      .select()
      .from(otpChallenges)
      .where(and(eq(otpChallenges.phone, phone), gt(otpChallenges.createdAt, cooldownThreshold)))
      .limit(1);

    if (recentChallenges.length > 0) {
      throw new BadRequestException({
        code: ErrorCode.OTP_RATE_LIMITED,
        message: `Please wait ${this.OTP_RESEND_COOLDOWN_SECONDS} seconds before requesting another OTP`,
      });
    }

    const otp = this.generateOtp();
    const otpHash = await PasswordUtil.hash(otp);
    const expiresAt = new Date(Date.now() + this.OTP_EXPIRY_MINUTES * 60 * 1000);

    await db.insert(otpChallenges).values({
      phone,
      otpHash,
      expiresAt,
      attemptCount: 0,
      maxAttempts: this.OTP_MAX_ATTEMPTS,
    });

    this.logger.log(`OTP generated for phone: ${phone}, expires at: ${expiresAt.toISOString()}`);

    if (this.configService.get('NODE_ENV') === 'development') {
      this.logger.debug(`[DEV MODE] OTP for ${phone}: ${otp}`);
    }

    await this.smsService.sendOtp(phone, otp);

    return {
      success: true,
      message: 'OTP sent successfully',
    };
  }

  async verifyOtp(
    phone: string,
    otp: string,
    userAgent?: string,
    ipAddress?: string,
  ): Promise<SessionResponseDto> {
    this.logger.log(`OTP verification attempt for phone: ${phone}`);

    const db = this.databaseService.getDb();
    const now = new Date();

    const challenges = await db
      .select()
      .from(otpChallenges)
      .where(
        and(
          eq(otpChallenges.phone, phone),
          gt(otpChallenges.expiresAt, now),
          isNull(otpChallenges.consumedAt),
        ),
      )
      .orderBy(desc(otpChallenges.createdAt))
      .limit(1);

    if (challenges.length === 0) {
      throw new UnauthorizedException({
        code: ErrorCode.OTP_EXPIRED,
        message: 'OTP has expired or does not exist',
      });
    }

    const challenge = challenges[0];

    if (challenge.attemptCount >= challenge.maxAttempts) {
      await db
        .update(otpChallenges)
        .set({ consumedAt: now })
        .where(eq(otpChallenges.id, challenge.id));

      throw new UnauthorizedException({
        code: ErrorCode.OTP_ATTEMPTS_EXCEEDED,
        message: 'Maximum OTP attempts exceeded. Please request a new OTP.',
      });
    }

    const isValid = await PasswordUtil.compare(otp, challenge.otpHash);

    if (!isValid) {
      await db
        .update(otpChallenges)
        .set({ attemptCount: challenge.attemptCount + 1 })
        .where(eq(otpChallenges.id, challenge.id));

      this.logger.warn(
        `Invalid OTP attempt for phone: ${phone}, attempt: ${challenge.attemptCount + 1}`,
      );

      throw new UnauthorizedException({
        code: ErrorCode.OTP_INVALID,
        message: 'Invalid OTP',
      });
    }

    await db
      .update(otpChallenges)
      .set({ consumedAt: now })
      .where(eq(otpChallenges.id, challenge.id));

    this.logger.log(`OTP verified successfully for phone: ${phone}`);

    const { user, merchant, membership } = await this.findOrCreateTenantForPhone(phone);

    const sessionToken = this.generateSessionToken();
    const tokenPrefix = this.generateTokenPrefix(sessionToken);
    const tokenHash = await PasswordUtil.hash(sessionToken);
    const sessionExpiresAt = new Date(Date.now() + this.SESSION_EXPIRY_HOURS * 60 * 60 * 1000);

    await db.insert(sessions).values({
      userId: user.id,
      merchantId: merchant.id,
      tokenPrefix,
      tokenHash,
      userAgent: userAgent || null,
      ipAddress: ipAddress || null,
      expiresAt: sessionExpiresAt,
    });

    this.logger.log(`Session created for user ${user.id}, merchant ${merchant.id}`);

    return this.buildSessionResponse(sessionToken, sessionExpiresAt, user, merchant, membership);
  }

  private async findOrCreateTenantForPhone(phone: string): Promise<{
    user: User;
    merchant: Merchant;
    membership: MerchantMember;
  }> {
    const db = this.databaseService.getDb();

    let userRows = await db.select().from(users).where(eq(users.phone, phone)).limit(1);

    if (userRows.length === 0) {
      const userId = crypto.randomUUID();
      await db.insert(users).values({
        id: userId,
        phone,
        displayName: null,
        platformRole: 'none',
        isActive: true,
      });
      userRows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      this.logger.log(`Created new user for phone: ${phone}`);
    }

    const user = userRows[0];

    await this.teamService.acceptPendingInvites(user.id, phone);

    const membershipRows = await db
      .select({
        membership: merchantMembers,
        merchant: merchants,
      })
      .from(merchantMembers)
      .innerJoin(merchants, eq(merchantMembers.merchantId, merchants.id))
      .where(eq(merchantMembers.userId, user.id));

    if (membershipRows.length > 0) {
      const preferred =
        membershipRows.find(
          (row) => row.membership.role === 'owner' && row.merchant.phone === phone,
        ) ??
        membershipRows.find((row) => row.membership.role === 'owner') ??
        membershipRows[0];

      await this.billingService.ensureFreeSubscription(preferred.merchant.id);
      return {
        user,
        merchant: preferred.merchant,
        membership: preferred.membership,
      };
    }

    const merchantId = crypto.randomUUID();
    const slug = this.generateSlug(phone);

    await db.insert(merchants).values({
      id: merchantId,
      phone,
      displayName: `فروشگاه ${phone}`,
      slug,
      status: 'active',
      isActive: true,
    });

    await db.insert(merchantSettings).values({
      merchantId,
      theme: 'default',
    });

    const merchantRows = await db.select().from(merchants).where(eq(merchants.id, merchantId)).limit(1);
    this.logger.log(`Auto-registered new merchant for phone: ${phone}`);
    await this.billingService.ensureFreeSubscription(merchantId);

    const membershipId = crypto.randomUUID();
    await db.insert(merchantMembers).values({
      id: membershipId,
      userId: user.id,
      merchantId,
      role: 'owner',
    });
    const newMembershipRows = await db
      .select()
      .from(merchantMembers)
      .where(eq(merchantMembers.id, membershipId))
      .limit(1);

    return { user, merchant: merchantRows[0], membership: newMembershipRows[0] };
  }

  private buildSessionResponse(
    token: string,
    expiresAt: Date,
    user: User,
    merchant: Merchant,
    membership: MerchantMember,
  ): SessionResponseDto {
    return {
      token,
      expiresAt: expiresAt.toISOString(),
      user: {
        id: user.id,
        phone: user.phone,
        displayName: user.displayName ?? undefined,
        platformRole: user.platformRole,
      },
      merchant: {
        id: merchant.id,
        phone: merchant.phone,
        displayName: merchant.displayName,
        slug: merchant.slug,
        bio: merchant.bio || undefined,
        status: merchant.status,
        createdAt: merchant.createdAt.toISOString(),
        onboardingCompleted: Boolean(merchant.onboardingCompletedAt),
      },
      membership: {
        role: membership.role,
      },
    };
  }

  private generateSlug(phone: string): string {
    const cleanPhone = phone.replace(/\D/g, '');
    return `merchant-${cleanPhone}`;
  }

  async validateSession(token: string): Promise<SessionValidationResult> {
    const invalid: SessionValidationResult = {
      valid: false,
      revoked: false,
      merchantId: '',
      userId: '',
      user: {} as User,
      merchant: {} as Merchant,
      membership: {} as MerchantMember,
    };

    const db = this.databaseService.getDb();
    const now = new Date();
    const tokenPrefix = this.generateTokenPrefix(token);

    const candidateSessions = await db
      .select()
      .from(sessions)
      .where(and(eq(sessions.tokenPrefix, tokenPrefix), gt(sessions.expiresAt, now)))
      .limit(5);

    for (const session of candidateSessions) {
      const isValid = await PasswordUtil.compare(token, session.tokenHash);
      if (!isValid) {
        continue;
      }

      if (session.revokedAt) {
        return { ...invalid, revoked: true };
      }

      await db.update(sessions).set({ lastSeenAt: now }).where(eq(sessions.id, session.id));

      const userRows = await db
        .select()
        .from(users)
        .where(eq(users.id, session.userId))
        .limit(1);

      const merchantRows = await db
        .select()
        .from(merchants)
        .where(eq(merchants.id, session.merchantId))
        .limit(1);

      if (userRows.length === 0 || merchantRows.length === 0) {
        return invalid;
      }

      const membershipRows = await db
        .select()
        .from(merchantMembers)
        .where(
          and(
            eq(merchantMembers.userId, session.userId),
            eq(merchantMembers.merchantId, session.merchantId),
          ),
        )
        .limit(1);

      if (membershipRows.length === 0) {
        return invalid;
      }

      return {
        valid: true,
        revoked: false,
        merchantId: session.merchantId,
        userId: session.userId,
        user: userRows[0],
        merchant: merchantRows[0],
        membership: membershipRows[0],
      };
    }

    return invalid;
  }

  async revokeSession(token: string): Promise<void> {
    const db = this.databaseService.getDb();
    const now = new Date();
    const tokenPrefix = this.generateTokenPrefix(token);

    const candidateSessions = await db
      .select()
      .from(sessions)
      .where(and(eq(sessions.tokenPrefix, tokenPrefix), gt(sessions.expiresAt, now)))
      .limit(5);

    for (const session of candidateSessions) {
      const isValid = await PasswordUtil.compare(token, session.tokenHash);
      if (isValid) {
        await db.update(sessions).set({ revokedAt: now }).where(eq(sessions.id, session.id));
        this.logger.log(`Session revoked: ${session.id}`);
        return;
      }
    }
  }

  async getSessionFromToken(token: string): Promise<SessionResponseDto | null> {
    const context = await this.validateSession(token);
    if (!context.valid || context.revoked) {
      return null;
    }

    const sessionRows = await this.databaseService
      .getDb()
      .select()
      .from(sessions)
      .where(
        and(
          eq(sessions.userId, context.userId),
          eq(sessions.merchantId, context.merchantId),
          gt(sessions.expiresAt, new Date()),
          isNull(sessions.revokedAt),
        ),
      )
      .orderBy(desc(sessions.createdAt))
      .limit(1);

    if (sessionRows.length === 0) {
      return null;
    }

    return this.buildSessionResponse(
      token,
      sessionRows[0].expiresAt,
      context.user,
      context.merchant,
      context.membership,
    );
  }
}