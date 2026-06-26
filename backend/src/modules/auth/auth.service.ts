import {
  BadRequestException,
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import { randomBytes, createHash } from 'crypto';
import { DatabaseService } from '../../shared/database/database.service';
import {
  auditEvents,
  merchants,
  merchantSettings,
  otpChallenges,
  sessions,
} from '../../shared/database/schema';
import { PasswordUtil } from '../../shared/utils/password.util';
import { AuthSessionView, CurrentMerchant } from './auth.types';
import {
  AUTH_CLOCK,
  OTP_CODE_GENERATOR,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
  SESSION_TTL_MS,
  SMS_PROVIDER,
} from './auth.constants';
import { OtpCodeGenerator } from './otp-code.generator';
import { SmsProvider } from './sms.provider';

@Injectable()
export class AuthService {
  constructor(
    private readonly databaseService: DatabaseService,
    @Inject(SMS_PROVIDER) private readonly smsProvider: SmsProvider,
    @Inject(OTP_CODE_GENERATOR) private readonly otpCodeGenerator: OtpCodeGenerator,
    @Inject(AUTH_CLOCK) private readonly clock: () => Date,
  ) {}

  async requestOtp(phone: string): Promise<{ expiresAt: Date; cooldownSeconds: number }> {
    const normalizedPhone = this.normalizePhone(phone);
    const db = this.databaseService.getDb();
    const [latest] = await db
      .select()
      .from(otpChallenges)
      .where(eq(otpChallenges.phone, normalizedPhone))
      .orderBy(desc(otpChallenges.createdAt))
      .limit(1);

    const now = this.clock();

    if (latest && now.getTime() - latest.createdAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
      throw new BadRequestException('OTP resend cooldown is still active');
    }

    const code = this.otpCodeGenerator.generate();
    const expiresAt = new Date(now.getTime() + OTP_TTL_MS);
    await db.insert(otpChallenges).values({
      phone: normalizedPhone,
      otpHash: await PasswordUtil.hash(code),
      expiresAt,
      maxAttempts: OTP_MAX_ATTEMPTS,
    });

    try {
      await this.smsProvider.sendOtp({ phone: normalizedPhone, code, expiresAt });
    } catch {
      throw new ServiceUnavailableException('OTP delivery is temporarily unavailable');
    }

    await this.recordAuditEvent({
      actorType: 'anonymous',
      eventType: 'auth.otp_requested',
      entityType: 'otp_challenge',
      entityId: null,
      payloadJson: { phoneLast4: normalizedPhone.slice(-4), expiresAt: expiresAt.toISOString() },
    });

    return { expiresAt, cooldownSeconds: Math.ceil(OTP_RESEND_COOLDOWN_MS / 1000) };
  }

  async verifyOtp(phone: string, code: string): Promise<AuthSessionView> {
    const normalizedPhone = this.normalizePhone(phone);
    const db = this.databaseService.getDb();
    const [challenge] = await db
      .select()
      .from(otpChallenges)
      .where(
        and(
          eq(otpChallenges.phone, normalizedPhone),
          isNull(otpChallenges.consumedAt),
          gt(otpChallenges.expiresAt, this.clock()),
        ),
      )
      .orderBy(desc(otpChallenges.createdAt))
      .limit(1);

    if (!challenge) {
      await this.recordAuditEvent({
        actorType: 'anonymous',
        eventType: 'auth.login_failed',
        entityType: 'otp_challenge',
        entityId: null,
        payloadJson: {
          phoneLast4: normalizedPhone.slice(-4),
          reason: 'missing_or_expired_challenge',
        },
      });
      throw new UnauthorizedException('Invalid or expired OTP');
    }

    if (challenge.attemptCount >= challenge.maxAttempts) {
      await this.recordAuditEvent({
        actorType: 'anonymous',
        eventType: 'auth.login_failed',
        entityType: 'otp_challenge',
        entityId: challenge.id,
        payloadJson: { phoneLast4: normalizedPhone.slice(-4), reason: 'max_attempts_exceeded' },
      });
      throw new UnauthorizedException('Maximum OTP attempts exceeded');
    }

    const isValid = await PasswordUtil.compare(code, challenge.otpHash);
    if (!isValid) {
      await db
        .update(otpChallenges)
        .set({ attemptCount: challenge.attemptCount + 1 })
        .where(eq(otpChallenges.id, challenge.id));
      await this.recordAuditEvent({
        actorType: 'anonymous',
        eventType: 'auth.login_failed',
        entityType: 'otp_challenge',
        entityId: challenge.id,
        payloadJson: {
          phoneLast4: normalizedPhone.slice(-4),
          reason: 'invalid_code',
          attemptCount: challenge.attemptCount + 1,
        },
      });
      throw new UnauthorizedException('Invalid or expired OTP');
    }

    const merchant = await this.findOrCreateMerchant(normalizedPhone);
    await db
      .update(otpChallenges)
      .set({ consumedAt: this.clock() })
      .where(eq(otpChallenges.id, challenge.id));

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(this.clock().getTime() + SESSION_TTL_MS);
    const [session] = await db
      .insert(sessions)
      .values({
        merchantId: merchant.id,
        tokenHash: this.hashToken(token),
        expiresAt,
      })
      .returning();

    await this.recordAuditEvent({
      actorId: merchant.id,
      actorType: 'merchant',
      eventType: 'auth.otp_verified',
      entityType: 'otp_challenge',
      entityId: challenge.id,
      payloadJson: { phoneLast4: normalizedPhone.slice(-4) },
    });
    await this.recordAuditEvent({
      actorId: merchant.id,
      actorType: 'merchant',
      eventType: 'auth.session_created',
      entityType: 'session',
      entityId: session?.id ?? null,
      payloadJson: { expiresAt: expiresAt.toISOString() },
    });

    return { token, expiresAt, merchant: this.toMerchantView(merchant) };
  }

  async getCurrentSession(token: string): Promise<CurrentMerchant> {
    const db = this.databaseService.getDb();
    const [row] = await db
      .select({ session: sessions, merchant: merchants })
      .from(sessions)
      .innerJoin(merchants, eq(sessions.merchantId, merchants.id))
      .where(
        and(
          eq(sessions.tokenHash, this.hashToken(token)),
          isNull(sessions.revokedAt),
          gt(sessions.expiresAt, this.clock()),
          eq(merchants.isActive, true),
        ),
      )
      .limit(1);

    if (!row) {
      throw new UnauthorizedException('Invalid or expired session');
    }

    await db
      .update(sessions)
      .set({ lastSeenAt: this.clock() })
      .where(eq(sessions.id, row.session.id));
    return { sessionId: row.session.id, merchant: row.merchant };
  }

  async logout(token: string): Promise<{ revoked: true }> {
    const db = this.databaseService.getDb();
    const [session] = await db
      .update(sessions)
      .set({ revokedAt: this.clock() })
      .where(eq(sessions.tokenHash, this.hashToken(token)))
      .returning();
    await this.recordAuditEvent({
      actorId: session?.merchantId ?? null,
      actorType: session ? 'merchant' : 'anonymous',
      eventType: 'auth.logout',
      entityType: 'session',
      entityId: session?.id ?? null,
      payloadJson: { revoked: true },
    });
    return { revoked: true };
  }

  private async recordAuditEvent(event: {
    actorId?: string | null;
    actorType: 'anonymous' | 'merchant';
    eventType: string;
    entityType: string;
    entityId?: string | null;
    payloadJson?: Record<string, unknown>;
  }) {
    await this.databaseService
      .getDb()
      .insert(auditEvents)
      .values({
        actorId: event.actorId ?? null,
        actorType: event.actorType,
        eventType: event.eventType,
        entityType: event.entityType,
        entityId: event.entityId ?? null,
        payloadJson: event.payloadJson ?? {},
      });
  }

  private async findOrCreateMerchant(phone: string) {
    const db = this.databaseService.getDb();
    const [existing] = await db.select().from(merchants).where(eq(merchants.phone, phone)).limit(1);
    if (existing) {
      return existing;
    }

    const slug = `merchant-${phone.replace(/\D/g, '').slice(-10)}`;
    const [created] = await db
      .insert(merchants)
      .values({ phone, displayName: `Seller ${phone.slice(-4)}`, slug })
      .returning();
    await db.insert(merchantSettings).values({ merchantId: created.id, contactPhone: phone });
    return created;
  }

  private normalizePhone(phone: string): string {
    return phone.replace(/[\s()-]/g, '');
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private toMerchantView(merchant: Awaited<ReturnType<AuthService['findOrCreateMerchant']>>) {
    return {
      id: merchant.id,
      phone: merchant.phone,
      displayName: merchant.displayName,
      slug: merchant.slug,
      status: merchant.status,
    };
  }
}
