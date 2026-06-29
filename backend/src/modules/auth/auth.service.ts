// path: backend/src/modules/auth/auth.service.ts
import { Injectable, Logger, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { eq, and, gt, sql, isNull, desc } from 'drizzle-orm';
import { randomBytes } from 'crypto';
import { DatabaseService } from '../../shared/database/database.service';
import { otpChallenges, sessions, merchants, merchantSettings } from '../../shared/database/schema';
import { PasswordUtil } from '../../shared/utils/password.util';
import { ErrorCode } from '../../shared/enums/error-codes.enum';
import { SessionResponseDto } from './dto/session-response.dto';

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
  ) {}

  /**
   * Generate a 6-digit OTP code
   */
  private generateOtp(): string {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    return otp;
  }

  /**
   * Generate a secure session token
   */
  private generateSessionToken(): string {
    return randomBytes(this.SESSION_TOKEN_LENGTH).toString('hex');
  }

  /**
   * Generate a short prefix for fast token lookup (first 8 bytes = 16 hex chars)
   */
  private generateTokenPrefix(token: string): string {
    return token.substring(0, 16);
  }

  /**
   * Get merchant by ID
   */
  async getMerchantById(merchantId: string) {
    const db = this.databaseService.getDb();
    const merchantList = await db
      .select()
      .from(merchants)
      .where(eq(merchants.id, merchantId))
      .limit(1);

    return merchantList.length > 0 ? merchantList[0] : null;
  }

  /**
   * Request an OTP for a phone number
   */
  async requestOtp(phone: string): Promise<{ success: boolean; message: string }> {
    this.logger.log(`OTP request for phone: ${phone}`);

    // Check for recent OTP requests to prevent spam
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

    // Generate OTP
    const otp = this.generateOtp();
    const otpHash = await PasswordUtil.hash(otp);
    const expiresAt = new Date(Date.now() + this.OTP_EXPIRY_MINUTES * 60 * 1000);

    // Store OTP challenge
    await db.insert(otpChallenges).values({
      phone,
      otpHash,
      expiresAt,
      attemptCount: 0,
      maxAttempts: this.OTP_MAX_ATTEMPTS,
    });

    // Log safely (never log actual OTP)
    this.logger.log(`OTP generated for phone: ${phone}, expires at: ${expiresAt.toISOString()}`);

    // In production, this would send the OTP via SMS
    // For development/testing, we'll log it (but in production this should never happen)
    if (this.configService.get('NODE_ENV') === 'development') {
      this.logger.debug(`[DEV MODE] OTP for ${phone}: ${otp}`);
    }

    return {
      success: true,
      message: 'OTP sent successfully',
    };
  }

  /**
   * Verify an OTP and create a session
   */
  async verifyOtp(
    phone: string,
    otp: string,
    userAgent?: string,
    ipAddress?: string,
  ): Promise<SessionResponseDto> {
    this.logger.log(`OTP verification attempt for phone: ${phone}`);

    const db = this.databaseService.getDb();

    // Find active OTP challenge
    const now = new Date();
    const challenges = await db
      .select()
      .from(otpChallenges)
      .where(and(eq(otpChallenges.phone, phone), gt(otpChallenges.expiresAt, now), isNull(otpChallenges.consumedAt)))
      .orderBy(desc(otpChallenges.createdAt))
      .limit(1);

    if (challenges.length === 0) {
      throw new UnauthorizedException({
        code: ErrorCode.OTP_EXPIRED,
        message: 'OTP has expired or does not exist',
      });
    }

    const challenge = challenges[0];

    // Check attempt limits
    if (challenge.attemptCount >= challenge.maxAttempts) {
      // Mark as consumed to prevent further attempts
      await db
        .update(otpChallenges)
        .set({ consumedAt: now })
        .where(eq(otpChallenges.id, challenge.id));

      throw new UnauthorizedException({
        code: ErrorCode.OTP_ATTEMPTS_EXCEEDED,
        message: 'Maximum OTP attempts exceeded. Please request a new OTP.',
      });
    }

    // Verify OTP hash
    const isValid = await PasswordUtil.compare(otp, challenge.otpHash);

    if (!isValid) {
      // Increment attempt count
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

    // Mark OTP as consumed
    await db
      .update(otpChallenges)
      .set({ consumedAt: now })
      .where(eq(otpChallenges.id, challenge.id));

    this.logger.log(`OTP verified successfully for phone: ${phone}`);

    // Find or create merchant
    let merchant = await db.select().from(merchants).where(eq(merchants.phone, phone)).limit(1);

    if (merchant.length === 0) {
      // Auto-register merchant
      const merchantId = crypto.randomUUID();
      const slug = this.generateSlug(phone);

      // First merchant gets admin role, others get merchant role
      const existingMerchantCount = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(merchants);

      const role = existingMerchantCount[0].count === 0 ? 'admin' : 'merchant';

      await db.insert(merchants).values({
        id: merchantId,
        phone,
        displayName: `Merchant ${phone}`,
        slug,
        role,
        status: 'active',
        isActive: true,
      });

      // Create default merchant settings
      await db.insert(merchantSettings).values({
        merchantId,
        theme: 'default',
      });

      merchant = await db.select().from(merchants).where(eq(merchants.phone, phone)).limit(1);

      this.logger.log(`Auto-registered new merchant for phone: ${phone}`);
    }

    const merchantData = merchant[0];

    // Create session
    const sessionToken = this.generateSessionToken();
    const tokenPrefix = this.generateTokenPrefix(sessionToken);
    const tokenHash = await PasswordUtil.hash(sessionToken);
    const sessionExpiresAt = new Date(Date.now() + this.SESSION_EXPIRY_HOURS * 60 * 60 * 1000);

    await db.insert(sessions).values({
      merchantId: merchantData.id,
      tokenPrefix,
      tokenHash,
      userAgent: userAgent || null,
      ipAddress: ipAddress || null,
      expiresAt: sessionExpiresAt,
    });

    this.logger.log(`Session created for merchant: ${merchantData.id}`);

    return {
      token: sessionToken,
      expiresAt: sessionExpiresAt.toISOString(),
      merchant: {
        id: merchantData.id,
        phone: merchantData.phone,
        displayName: merchantData.displayName,
        slug: merchantData.slug,
        bio: merchantData.bio || undefined,
        status: merchantData.status,
        createdAt: merchantData.createdAt.toISOString(),
      },
    };
  }

  /**
   * Generate a unique slug from phone number
   */
  private generateSlug(phone: string): string {
    // Remove + and special characters, keep only digits
    const cleanPhone = phone.replace(/\D/g, '');
    return `merchant-${cleanPhone}`;
  }

  /**
   * Validate a session token using fast prefix lookup
   */
  async validateSession(token: string): Promise<{ merchantId: string; valid: boolean }> {
    const db = this.databaseService.getDb();
    const now = new Date();
    const tokenPrefix = this.generateTokenPrefix(token);

    // Fast lookup by prefix (indexed), then verify full hash
    const candidateSessions = await db
      .select()
      .from(sessions)
      .where(
        and(
          eq(sessions.tokenPrefix, tokenPrefix),
          gt(sessions.expiresAt, now),
        ),
      )
      .limit(5);

    for (const session of candidateSessions) {
      const isValid = await PasswordUtil.compare(token, session.tokenHash);
      if (isValid) {
        // Update last seen
        await db.update(sessions).set({ lastSeenAt: now }).where(eq(sessions.id, session.id));

        return {
          merchantId: session.merchantId,
          valid: true,
        };
      }
    }

    return {
      merchantId: '',
      valid: false,
    };
  }

  /**
   * Revoke a session
   */
  async revokeSession(token: string): Promise<void> {
    const db = this.databaseService.getDb();
    const now = new Date();
    const tokenPrefix = this.generateTokenPrefix(token);

    const candidateSessions = await db
      .select()
      .from(sessions)
      .where(
        and(
          eq(sessions.tokenPrefix, tokenPrefix),
          gt(sessions.expiresAt, now),
        ),
      )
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
}
