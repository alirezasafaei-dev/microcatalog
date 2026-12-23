import { INestApplication, ServiceUnavailableException } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import request from 'supertest';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from '../../shared/database/schema';
import { eq, sql } from 'drizzle-orm';
import { contractDatabase } from '../../shared/test-utils/contract-database';
import { createTestApp } from '../../shared/test-utils';
import { seedMerchantWithAuth } from '../../shared/test-utils/auth-seed';
import { SmsService } from '../../shared/services/sms/sms.service';
import { PasswordUtil } from '../../shared/utils/password.util';

describe('Auth API Contract', () => {
  let app: INestApplication;
  let pool: Pool;
  let db: ReturnType<typeof drizzle<typeof schema>>;

  beforeAll(async () => {
    pool = new Pool(contractDatabase(process.env));
    db = drizzle(pool, { schema });

    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('sessions')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('otp_challenges')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('merchant_settings')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('merchant_members')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('merchants')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('users')} CASCADE;`);

    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  describe('POST /api/v1/auth/otp/request', () => {
    it('should reject invalid phone format', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/otp/request')
        .send({ phone: 'invalid' })
        .expect(400)
        .expect((res) => {
          expect(res.body.success).toBe(false);
          expect(res.body.error.code).toBe('VALIDATION_ERROR');
        });
    });

    it('rejects an uninvited phone before creating an OTP or an account', async () => {
      const phone = '+989120000001';

      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/request')
        .send({ phone })
        .expect(401)
        .expect((res) => {
          expect(res.body.error.code).toBe('AUTH_MEMBERSHIP_REQUIRED');
        });

      const userCount = await db.execute(sql`SELECT count(*)::int AS total FROM users`);
      const merchantCount = await db.execute(sql`SELECT count(*)::int AS total FROM merchants`);
      const challengeCount = await db.execute(
        sql`SELECT count(*)::int AS total FROM otp_challenges WHERE phone = ${phone}`,
      );

      expect(userCount.rows[0].total).toBe(0);
      expect(merchantCount.rows[0].total).toBe(0);
      expect(challengeCount.rows[0].total).toBe(0);
    });

    it('sends an OTP only to an existing active merchant member', async () => {
      const merchant = await seedMerchantWithAuth(db, {
        phone: '+989120000011',
        slug: 'auth-existing-member',
      });
      await db
        .delete(schema.otpChallenges)
        .where(sql`${schema.otpChallenges.phone} = ${merchant.phone}`);

      return request(app.getHttpServer())
        .post('/api/v1/auth/otp/request')
        .send({ phone: merchant.phone })
        .expect(201)
        .expect((res) => {
          expect(res.body.success).toBe(true);
          expect(res.body.data.success).toBe(true);
          expect(res.body.data.message).toBe('OTP sent successfully');
          expect(res.body.data).not.toHaveProperty('otp');
        });
    });

    it('accepts Persian local digits for an approved member', async () => {
      const merchant = await seedMerchantWithAuth(db, {
        phone: '+989120000012',
        slug: 'auth-persian-number-member',
      });
      await db
        .delete(schema.otpChallenges)
        .where(sql`${schema.otpChallenges.phone} = ${merchant.phone}`);

      return request(app.getHttpServer())
        .post('/api/v1/auth/otp/request')
        .send({ phone: '۰۹۱۲۰۰۰۰۰۱۲' })
        .expect(201);
    });

    it('should enforce resend cooldown', async () => {
      const merchant = await seedMerchantWithAuth(db, {
        phone: '+989120000002',
        slug: 'auth-cooldown-member',
      });
      await db
        .delete(schema.otpChallenges)
        .where(sql`${schema.otpChallenges.phone} = ${merchant.phone}`);
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/request')
        .send({ phone: merchant.phone })
        .expect(201);

      return request(app.getHttpServer())
        .post('/api/v1/auth/otp/request')
        .send({ phone: merchant.phone })
        .expect(400)
        .expect((res) => {
          expect(res.body.error.code).toBe('OTP_RATE_LIMITED');
        });
    });

    it('allows only one simultaneous code and invalidates earlier codes after successful delivery', async () => {
      const account = await seedMerchantWithAuth(db, {
        phone: '+989000000018',
        slug: 'issuer-race',
      });
      await db
        .update(schema.otpChallenges)
        .set({ createdAt: new Date(Date.now() - 120000) })
        .where(sql`${schema.otpChallenges.phone} = ${account.phone}`);
      const issue = () =>
        request(app.getHttpServer())
          .post('/api/v1/auth/otp/request')
          .send({ phone: account.phone });
      const replies = await Promise.all([issue(), issue()]);
      expect(replies.map((r) => r.status).sort()).toEqual([201, 400]);
      const rows = await db.execute(
        sql`SELECT count(*)::int as n FROM otp_challenges WHERE phone = ${account.phone} AND consumed_at IS NULL`,
      );
      expect(rows.rows[0].n).toBe(1);
    });

    it('never claims success or keeps a usable challenge after delivery failure', async () => {
      const { phone } = await seedMerchantWithAuth(db, {
        phone: '+989000000011',
        slug: 'otp-failure',
      });
      await db.delete(schema.otpChallenges).where(sql`${schema.otpChallenges.phone} = ${phone}`);
      const send = jest
        .spyOn(SmsService.prototype, 'sendOtp')
        .mockRejectedValueOnce(new ServiceUnavailableException());
      try {
        await request(app.getHttpServer())
          .post('/api/v1/auth/otp/request')
          .send({ phone })
          .expect(503);
        const remaining = await db
          .select()
          .from(schema.otpChallenges)
          .where(sql`${schema.otpChallenges.phone} = ${phone}`);
        expect(remaining).toHaveLength(0);
      } finally {
        send.mockRestore();
      }
    });
  });

  describe('POST /api/v1/auth/otp/verify', () => {
    it('should reject invalid OTP', async () => {
      const merchant = await seedMerchantWithAuth(db, {
        phone: '+989120000003',
        slug: 'auth-invalid-otp-member',
      });
      await db
        .delete(schema.otpChallenges)
        .where(sql`${schema.otpChallenges.phone} = ${merchant.phone}`);
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/request')
        .send({ phone: merchant.phone })
        .expect(201);

      return request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify')
        .send({ phone: merchant.phone, otp: '000000' })
        .expect(401)
        .expect((res) => {
          expect(res.body.error.code).toBe('OTP_INVALID');
        });
    });

    it('should reject expired OTP format', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify')
        .send({ phone: '+989120000003', otp: 'abc' })
        .expect(400);
    });

    it('rejects a correctly issued code after its five-minute validity window', async () => {
      const { phone } = await seedMerchantWithAuth(db, {
        phone: '+989000000088',
        slug: 'otp-expiry-window',
      });
      const match = eq(schema.otpChallenges.phone, phone);
      await db.delete(schema.otpChallenges).where(match);
      let delivered = '';
      const send = jest
        .spyOn(SmsService.prototype, 'sendOtp')
        .mockImplementationOnce(async (_phone, code) => {
          delivered = code;
        });
      try {
        const before = Date.now();
        await request(app.getHttpServer())
          .post('/api/v1/auth/otp/request')
          .send({ phone })
          .expect(201);
        const [record] = await db
          .select({ expiresAt: schema.otpChallenges.expiresAt })
          .from(schema.otpChallenges)
          .where(match);
        expect(record.expiresAt.getTime()).toBeGreaterThanOrEqual(before + 300000);
        expect(record.expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + 300000);
        await db
          .update(schema.otpChallenges)
          .set({ expiresAt: new Date(Date.now() - 1000) })
          .where(match);
        await request(app.getHttpServer())
          .post('/api/v1/auth/otp/verify')
          .send({ phone, otp: delivered })
          .expect(401)
          .expect((response) => {
            expect(response.body.error.code).toBe('OTP_EXPIRED');
          });
      } finally {
        send.mockRestore();
      }
    });

    it('rejects a valid issued OTP when the member is no longer eligible', async () => {
      const merchant = await seedMerchantWithAuth(db, {
        phone: '+989120000004',
        slug: 'auth-revoked-member',
      });
      await db
        .delete(schema.merchantMembers)
        .where(sql`${schema.merchantMembers.userId} = ${merchant.userId}`);

      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify')
        .send({ phone: merchant.phone, otp: merchant.otp })
        .expect(401)
        .expect((res) => {
          expect(res.body.error.code).toBe('AUTH_MEMBERSHIP_REQUIRED');
        });

      const sessionCount = await db.execute(sql`SELECT count(*)::int AS total FROM sessions`);
      expect(sessionCount.rows[0].total).toBe(0);
    });

    it('cannot create an account from a valid pre-existing challenge alone', async () => {
      const phone = '+989000000012';
      const otp = String(randomInt(100000, 1000000));
      await db.insert(schema.otpChallenges).values({
        phone,
        otpHash: await PasswordUtil.hash(otp),
        expiresAt: new Date(Date.now() + 60000),
      });
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify')
        .send({ phone, otp })
        .expect(401);
      const user = await db
        .select()
        .from(schema.users)
        .where(sql`${schema.users.phone} = ${phone}`);
      const store = await db
        .select()
        .from(schema.merchants)
        .where(sql`${schema.merchants.phone} = ${phone}`);
      expect(user).toHaveLength(0);
      expect(store).toHaveLength(0);
    });

    it('counts simultaneous wrong attempts atomically and consumes a correct code only once', async () => {
      const { phone, otp } = await seedMerchantWithAuth(db, {
        phone: '+989000000013',
        slug: 'otp-use-once',
      });
      const verify = (value: string) =>
        request(app.getHttpServer()).post('/api/v1/auth/otp/verify').send({ phone, otp: value });
      await Promise.all([verify('000000').expect(401), verify('000000').expect(401)]);
      const [challenge] = await db
        .select()
        .from(schema.otpChallenges)
        .where(sql`${schema.otpChallenges.phone} = ${phone}`);
      expect(challenge.attemptCount).toBe(2);
      const replies = await Promise.all([verify(otp), verify(otp)]);
      expect(replies.map((r) => r.status).sort()).toEqual([201, 401]);
    });
  });

  describe('GET /api/v1/auth/session', () => {
    it('should reject without auth token', () => {
      return request(app.getHttpServer())
        .get('/api/v1/auth/session')
        .expect(401)
        .expect((res) => {
          expect(res.body.error.code).toBe('AUTH_TOKEN_MISSING');
        });
    });

    it('should reject with invalid token', () => {
      return request(app.getHttpServer())
        .get('/api/v1/auth/session')
        .set('Authorization', 'Bearer invalidtoken')
        .expect(401)
        .expect((res) => {
          expect(res.body.error.code).toBe('AUTH_TOKEN_INVALID');
        });
    });
  });

  it('uses a host-only HttpOnly session without exposing it in JSON or accepting cross-site writes', async () => {
    const site = 'https://store.example.test';
    const old = { cookie: process.env.DOKANLINK_COOKIE_SESSION, origin: process.env.FRONTEND_URL };
    const { phone, otp } = await seedMerchantWithAuth(db, {
      phone: '+989000000094',
      slug: 'browser-session',
    });
    try {
      process.env.DOKANLINK_COOKIE_SESSION = 'true';
      process.env.FRONTEND_URL = site;
      const api = () => request(app.getHttpServer());
      const send = () => api().post('/api/v1/auth/otp/verify').send({ phone, otp });
      await send().set('Origin', 'https://other.example.test').expect(403);
      await send().expect(403);
      await api().post('/api/v1/auth/otp/request').send({ phone }).expect(403);
      const verified = await send().set('Origin', site).expect(201);
      expect(verified.body.data.token).toBeUndefined();
      expect(verified.headers['cache-control']).toContain('no-store');
      const set = String(verified.headers['set-cookie'][0]);
      const cookie = set.split(';')[0];
      expect(/^__Host-dl_session=[a-f0-9]{128}$/.test(cookie)).toBe(true);
      for (const attr of ['Path=/', 'Secure', 'HttpOnly', 'SameSite=Strict', 'Expires=']) {
        expect(set.includes(attr)).toBe(true);
      }
      expect(set.includes('Domain=')).toBe(false);
      const session = '/api/v1/auth/session';
      await api()
        .get(session)
        .set('Authorization', 'Bearer ' + cookie.split('=')[1])
        .expect(401);
      await api()
        .get(session)
        .set('Cookie', cookie + '; ' + cookie)
        .expect(401);
      const active = await api().get(session).set('Cookie', cookie).expect(200);
      expect(active.body.data.token).toBeUndefined();
      expect(active.body.data.merchant.slug).toBe('browser-session');
      await api()
        .delete(session)
        .set('Cookie', cookie)
        .set('Origin', site + '.other.test')
        .expect(403);
      await api().delete(session).set('Cookie', cookie).expect(403);
      const revoked = await api()
        .delete(session)
        .set('Cookie', cookie)
        .set('Origin', site)
        .expect(200);
      expect(String(revoked.headers['set-cookie'][0]).startsWith('__Host-dl_session=;')).toBe(true);
      await api().get(session).set('Cookie', cookie).expect(401);
    } finally {
      if (old.cookie === undefined) delete process.env.DOKANLINK_COOKIE_SESSION;
      else process.env.DOKANLINK_COOKIE_SESSION = old.cookie;
      if (old.origin === undefined) delete process.env.FRONTEND_URL;
      else process.env.FRONTEND_URL = old.origin;
    }
  });

  describe('DELETE /api/v1/auth/session', () => {
    it('should reject without auth token', () => {
      return request(app.getHttpServer()).delete('/api/v1/auth/session').expect(401);
    });
  });
});
