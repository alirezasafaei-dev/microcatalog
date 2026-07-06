import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from '../database/schema';
import { PasswordUtil } from '../utils/password.util';

type TestDb = NodePgDatabase<typeof schema>;

export interface SeededMerchantAuth {
  userId: string;
  merchantId: string;
  phone: string;
  otp: string;
}

export async function seedMerchantWithAuth(
  db: TestDb,
  options: {
    phone: string;
    displayName?: string;
    slug?: string;
    otp?: string;
    platformRole?: 'none' | 'super_admin' | 'support';
  },
): Promise<SeededMerchantAuth> {
  const otp = options.otp ?? '123456';
  const otpHash = await PasswordUtil.hash(otp);
  const userId = crypto.randomUUID();
  const merchantId = crypto.randomUUID();
  const slug = options.slug ?? `store-${options.phone.replace(/\D/g, '')}`;

  await db.insert(schema.users).values({
    id: userId,
    phone: options.phone,
    displayName: options.displayName ?? 'Test User',
    platformRole: options.platformRole ?? 'none',
    isActive: true,
  });

  await db.insert(schema.merchants).values({
    id: merchantId,
    phone: options.phone,
    displayName: options.displayName ?? 'Test Store',
    slug,
    status: 'active',
    isActive: true,
  });

  await db.insert(schema.merchantMembers).values({
    userId,
    merchantId,
    role: 'owner',
  });

  await db.insert(schema.merchantSettings).values({
    merchantId,
    theme: 'default',
  });

  await db.insert(schema.otpChallenges).values({
    phone: options.phone,
    otpHash,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    attemptCount: 0,
    maxAttempts: 5,
  });

  return { userId, merchantId, phone: options.phone, otp };
}