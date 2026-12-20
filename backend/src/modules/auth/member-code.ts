import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { and, asc, eq, gt, isNull } from 'drizzle-orm';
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
): Promise<void> {
  await db.transaction(async (tx) => {
    // Concurrent requests for this member must share one cooldown and one active challenge.
    await tx.select({ id: users.id }).from(users).where(eq(users.phone, phone)).for('update');
    await authorizedTenant(tx, phone);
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
      otpHash,
      expiresAt: new Date(Date.now() + 5 * 60_000),
      attemptCount: 0,
      maxAttempts: 5,
    });
    // Delivery failure rolls back the new challenge as well as revocation of any previous one.
    await deliver(phone, code);
  });
}
