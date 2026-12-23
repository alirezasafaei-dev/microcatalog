import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { and, asc, eq, gt, isNull, count, sql } from 'drizzle-orm';
import { randomInt } from 'node:crypto';
import type { DatabaseService } from '../../shared/database/database.service';
import { merchantMembers, merchants, otpChallenges, users } from '../../shared/database/schema';
import { ErrorCode } from '../../shared/enums/error-codes.enum';
import { PasswordUtil } from '../../shared/utils/password.util';

type Db = DatabaseService['db'];

export async function authorizedTenant(db: Pick<Db, 'select'>, phone: string) {
  const memberships = await db
    .select({ user: users, membership: merchantMembers, merchant: merchants })
    .from(users)
    .innerJoin(merchantMembers, eq(merchantMembers.userId, users.id))
    .innerJoin(merchants, eq(merchantMembers.merchantId, merchants.id))
    .where(
      and(
        eq(users.phone, phone),
        eq(users.isActive, true),
        eq(merchants.status, 'active'),
        eq(merchants.isActive, true),
      ),
    )
    .orderBy(asc(merchantMembers.createdAt), asc(merchantMembers.id));

  if (!memberships.length) {
    throw new UnauthorizedException({
      code: ErrorCode.AUTH_MEMBERSHIP_REQUIRED,
      message: 'This account is not approved for the pilot',
    });
  }

  return (
    memberships.find((row) => row.membership.role === 'owner' && row.merchant.phone === phone) ??
    memberships.find((row) => row.membership.role === 'owner') ??
    memberships[0]
  );
}

// Only the trusted delivery adapter receives the code. No API response, file or log contains it.
export async function issueMemberCode(
  db: Db,
  phone: string,
  deliver: (phone: string, code: string) => Promise<void>,
  options: { register?: boolean; dailyLimit?: number } = {},
): Promise<void> {
  await db.transaction(async (tx) => {
    // Lock an unknown phone too, before there is a user row.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${phone}, 42))`);
    const [existing] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.phone, phone))
      .for('update');
    let purpose = 'login';
    if (!existing && options.register) {
      // A legacy or suspended merchant must never be replaced by a new account.
      const [legacy] = await tx
        .select({ id: merchants.id })
        .from(merchants)
        .where(eq(merchants.phone, phone));
      if (legacy)
        throw new UnauthorizedException({
          code: ErrorCode.AUTH_MEMBERSHIP_REQUIRED,
          message: 'Account is unavailable',
        });
      purpose = 'signup';
    } else {
      await authorizedTenant(tx, phone);
    }
    if (options.dailyLimit !== undefined) {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(7928610)`);
      const since = new Date(Date.now() - 86400000);
      const [daily] = await tx
        .select({ total: count() })
        .from(otpChallenges)
        .where(gt(otpChallenges.createdAt, since));
      const [perPhone] = await tx
        .select({ total: count() })
        .from(otpChallenges)
        .where(and(eq(otpChallenges.phone, phone), gt(otpChallenges.createdAt, since)));
      if (daily.total >= options.dailyLimit || perPhone.total >= 5) {
        throw new BadRequestException({
          code: ErrorCode.OTP_RATE_LIMITED,
          message: 'سقف ارسال کد تکمیل شده است. کمی بعد دوباره تلاش کنید.',
        });
      }
    }
    const [recent] = await tx
      .select({ id: otpChallenges.id })
      .from(otpChallenges)
      .where(
        and(
          eq(otpChallenges.phone, phone),
          gt(otpChallenges.createdAt, new Date(Date.now() - 60_000)),
        ),
      )
      .limit(1);
    if (recent) {
      throw new BadRequestException({
        code: ErrorCode.OTP_RATE_LIMITED,
        message: 'Please wait 60 seconds before requesting another OTP',
      });
    }
    const code = randomInt(100000, 1000000).toString();
    const otpHash = await PasswordUtil.hash(code);
    await tx
      .update(otpChallenges)
      .set({ consumedAt: new Date() })
      .where(and(eq(otpChallenges.phone, phone), isNull(otpChallenges.consumedAt)));
    await tx.insert(otpChallenges).values({
      phone,
      purpose,
      otpHash,
      expiresAt: new Date(Date.now() + 5 * 60_000),
      attemptCount: 0,
      maxAttempts: 5,
    });
    // Delivery failure rolls back the new challenge as well as revocation of any previous one.
    await deliver(phone, code);
  });
}
