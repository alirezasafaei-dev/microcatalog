import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import { randomBytes, createHash } from 'crypto';
import { DatabaseService } from '../../shared/database/database.service';
import { merchants, merchantSettings, otpChallenges, sessions } from '../../shared/database/schema';
import { PasswordUtil } from '../../shared/utils/password.util';
import { AuthSessionView, CurrentMerchant } from './auth.types';

@Injectable()
export class AuthService {
  private readonly otpTtlMs = 5 * 60 * 1000;
  private readonly sessionTtlMs = 30 * 24 * 60 * 60 * 1000;
  private readonly resendCooldownMs = 60 * 1000;

  constructor(private readonly databaseService: DatabaseService) {}

  async requestOtp(phone: string): Promise<{ expiresAt: Date; cooldownSeconds: number }> {
    const normalizedPhone = this.normalizePhone(phone);
    const db = this.databaseService.getDb();
    const [latest] = await db
      .select()
      .from(otpChallenges)
      .where(eq(otpChallenges.phone, normalizedPhone))
      .orderBy(desc(otpChallenges.createdAt))
      .limit(1);

    if (latest && Date.now() - latest.createdAt.getTime() < this.resendCooldownMs) {
      throw new BadRequestException('OTP resend cooldown is still active');
    }

    const code = this.generateOtp();
    const expiresAt = new Date(Date.now() + this.otpTtlMs);
    await db.insert(otpChallenges).values({
      phone: normalizedPhone,
      otpHash: await PasswordUtil.hash(code),
      expiresAt,
      maxAttempts: 5,
    });

    // TODO: deliver code through SMS provider. It is intentionally not returned by the API.
    return { expiresAt, cooldownSeconds: Math.ceil(this.resendCooldownMs / 1000) };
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
          gt(otpChallenges.expiresAt, new Date()),
        ),
      )
      .orderBy(desc(otpChallenges.createdAt))
      .limit(1);

    if (!challenge) {
      throw new UnauthorizedException('Invalid or expired OTP');
    }

    if (challenge.attemptCount >= challenge.maxAttempts) {
      throw new UnauthorizedException('Maximum OTP attempts exceeded');
    }

    const isValid = await PasswordUtil.compare(code, challenge.otpHash);
    if (!isValid) {
      await db
        .update(otpChallenges)
        .set({ attemptCount: challenge.attemptCount + 1 })
        .where(eq(otpChallenges.id, challenge.id));
      throw new UnauthorizedException('Invalid or expired OTP');
    }

    const merchant = await this.findOrCreateMerchant(normalizedPhone);
    await db
      .update(otpChallenges)
      .set({ consumedAt: new Date() })
      .where(eq(otpChallenges.id, challenge.id));

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + this.sessionTtlMs);
    await db.insert(sessions).values({
      merchantId: merchant.id,
      tokenHash: this.hashToken(token),
      expiresAt,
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
          gt(sessions.expiresAt, new Date()),
          eq(merchants.isActive, true),
        ),
      )
      .limit(1);

    if (!row) {
      throw new UnauthorizedException('Invalid or expired session');
    }

    await db.update(sessions).set({ lastSeenAt: new Date() }).where(eq(sessions.id, row.session.id));
    return { sessionId: row.session.id, merchant: row.merchant };
  }

  async logout(token: string): Promise<{ revoked: true }> {
    await this.databaseService
      .getDb()
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(eq(sessions.tokenHash, this.hashToken(token)));
    return { revoked: true };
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

  private generateOtp(): string {
    return String(Math.floor(100000 + Math.random() * 900000));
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
