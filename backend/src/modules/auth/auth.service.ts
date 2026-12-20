import { Injectable, UnauthorizedException } from '@nestjs/common';
import { eq, and, gt, isNull, desc, sql, lt } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { authorizedTenant, issueMemberCode } from './member-code';
import { DatabaseService } from '../../shared/database/database.service';
import {
  otpChallenges,
  sessions,
  merchants,
  users,
  merchantMembers,
} from '../../shared/database/schema';
import { PasswordUtil } from '../../shared/utils/password.util';
import { ErrorCode } from '../../shared/enums/error-codes.enum';
import { SessionResponseDto } from './dto/session-response.dto';
import { SmsService } from '../../shared/services/sms/sms.service';
import { BillingService } from '../billing/billing.service';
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
  private readonly SESSION_EXPIRY_HOURS = 24;
  private readonly SESSION_TOKEN_LENGTH = 64;

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly smsService: SmsService,
    private readonly billingService: BillingService,
  ) {}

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
    await issueMemberCode(this.databaseService.getDb(), phone, (recipient, code) =>
      this.smsService.sendOtp(recipient, code),
    );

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
        .set({ attemptCount: sql`${otpChallenges.attemptCount} + 1` })
        .where(
          and(
            eq(otpChallenges.id, challenge.id),
            isNull(otpChallenges.consumedAt),
            lt(otpChallenges.attemptCount, otpChallenges.maxAttempts),
          ),
        );

      throw new UnauthorizedException({
        code: ErrorCode.OTP_INVALID,
        message: 'Invalid OTP',
      });
    }

    const consumed = await db
      .update(otpChallenges)
      .set({ consumedAt: now })
      .where(
        and(
          eq(otpChallenges.id, challenge.id),
          isNull(otpChallenges.consumedAt),
          lt(otpChallenges.attemptCount, otpChallenges.maxAttempts),
          gt(otpChallenges.expiresAt, new Date()),
        ),
      )
      .returning({ id: otpChallenges.id });

    if (consumed.length === 0) {
      throw new UnauthorizedException({
        code: ErrorCode.OTP_EXPIRED,
        message: 'OTP has expired or does not exist',
      });
    }

    const { user, merchant, membership } = await authorizedTenant(db, phone);

    await this.billingService.ensureFreeSubscription(merchant.id);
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

    return this.buildSessionResponse(sessionToken, sessionExpiresAt, user, merchant, membership);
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

      const userRows = await db.select().from(users).where(eq(users.id, session.userId)).limit(1);

      const merchantRows = await db
        .select()
        .from(merchants)
        .where(eq(merchants.id, session.merchantId))
        .limit(1);

      if (
        userRows.length === 0 ||
        merchantRows.length === 0 ||
        !userRows[0].isActive ||
        !merchantRows[0].isActive ||
        merchantRows[0].status !== 'active'
      ) {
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
