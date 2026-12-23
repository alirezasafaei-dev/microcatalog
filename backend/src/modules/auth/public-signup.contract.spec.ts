import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { eq, count, sql } from 'drizzle-orm';
import * as schema from '../../shared/database/schema';
import { contractDatabase } from '../../shared/test-utils/contract-database';
import { createTestApp } from '../../shared/test-utils';
import { SmsService } from '../../shared/services/sms/sms.service';
import { seedMerchant } from '../../shared/test-utils/auth-seed';

describe('public registration with verified phone ownership', () => {
  let app: INestApplication;
  let pool: Pool;
  const old = process.env.DOKANLINK_PUBLIC_SIGNUP;
  const codes = new Map<string, string>();
  beforeAll(async () => {
    process.env.DOKANLINK_PUBLIC_SIGNUP = 'true';
    pool = new Pool(contractDatabase(process.env));
    app = await createTestApp();
    jest.spyOn(SmsService.prototype, 'sendOtp').mockImplementation(async (phone, code) => {
      codes.set(phone, code);
    });
  });
  afterAll(async () => {
    jest.restoreAllMocks();
    if (app) await app.close();
    if (pool) await pool.end();
    if (old === undefined) delete process.env.DOKANLINK_PUBLIC_SIGNUP;
    else process.env.DOKANLINK_PUBLIC_SIGNUP = old;
  });
  it('requires explicit registration consent, creates only after OTP verification and cannot create a second merchant', async () => {
    const db = drizzle(pool, { schema });
    await db.execute(sql.raw('TRUNCATE TABLE users, merchants, otp_challenges CASCADE'));
    const phone = '+989000000091';
    const otpRequest = (payload: object) =>
      request(app.getHttpServer()).post('/api/v1/auth/otp/request').send(payload);
    const verify = (otp: string) =>
      request(app.getHttpServer()).post('/api/v1/auth/otp/verify').send({ phone, otp });
    await otpRequest({ phone, register: true }).expect(400);
    await otpRequest({ phone }).expect(401);
    await otpRequest({ phone, register: true, acceptedTerms: true }).expect(201);
    const code = codes.get(phone)!;
    expect(code).toMatch(/^\d{6}$/);
    expect(await db.select().from(schema.users).where(eq(schema.users.phone, phone))).toHaveLength(
      0,
    );
    await verify(code === '000000' ? '111111' : '000000').expect(401);
    const results = await Promise.all([verify(code), verify(code)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 401]);
    const [user] = await db.select().from(schema.users).where(eq(schema.users.phone, phone));
    expect(user.platformRole).toBe('none');
    const [merchant] = await db
      .select()
      .from(schema.merchants)
      .where(eq(schema.merchants.phone, phone));
    expect(merchant.onboardingCompletedAt).toBeNull();
    expect(merchant.slug).not.toContain(phone.slice(-10));
    const [membership] = await db
      .select()
      .from(schema.merchantMembers)
      .where(eq(schema.merchantMembers.userId, user.id));
    expect(membership).toMatchObject({ merchantId: merchant.id, role: 'owner' });
    const [total] = await db.select({ total: count() }).from(schema.merchants);
    expect(total.total).toBe(1);
    await verify(code).expect(401);
    const suspended = await seedMerchant(db, {
      phone: '+989000000092',
      slug: 'suspended-registration',
    });
    await db
      .update(schema.merchants)
      .set({ status: 'suspended' })
      .where(eq(schema.merchants.id, suspended.merchantId));
    await otpRequest({ phone: suspended.phone, register: true, acceptedTerms: true }).expect(401);
    expect(codes.has(suspended.phone)).toBe(false);
  });
});
