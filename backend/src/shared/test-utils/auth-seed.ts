import { randomInt, randomUUID } from 'node:crypto';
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

interface MerchantOptions {
  phone: string;
  displayName?: string;
  slug?: string;
  otp?: string;
  platformRole?: 'none' | 'super_admin' | 'support';
}

export async function seedMerchant(db: TestDb, options: MerchantOptions) {
  const userId = crypto.randomUUID();
  const merchantId = crypto.randomUUID();
  const slug = options.slug ?? `store-${randomUUID()}`;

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

  return { userId, merchantId, phone: options.phone };
}

export async function seedMerchantWithAuth(
  db: TestDb,
  options: MerchantOptions,
): Promise<SeededMerchantAuth> {
  const account = await seedMerchant(db, options);
  const otp = options.otp ?? randomInt(100000, 1000000).toString();
  const otpHash = await PasswordUtil.hash(otp);
  await db.insert(schema.otpChallenges).values({
    phone: options.phone,
    otpHash,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    attemptCount: 0,
    maxAttempts: 5,
  });

  return { ...account, otp };
}
