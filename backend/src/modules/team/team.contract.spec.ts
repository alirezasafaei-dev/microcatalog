import { INestApplication, ServiceUnavailableException } from '@nestjs/common';
import { SmsService } from '../../shared/services/sms/sms.service';
import request from 'supertest';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { sql, eq } from 'drizzle-orm';
import * as schema from '../../shared/database/schema';
import { contractDatabase } from '../../shared/test-utils/contract-database';
import { createTestApp } from '../../shared/test-utils';
import { seedMerchantWithAuth } from '../../shared/test-utils/auth-seed';

describe('Team API Contract', () => {
  let app: INestApplication;
  let pool: Pool;

  async function resetTables() {
    const db = drizzle(pool, { schema });
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('merchant_invites')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('merchant_subscriptions')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('merchant_domains')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('sessions')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('otp_challenges')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('merchant_settings')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('merchant_members')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('merchants')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('users')} CASCADE;`);
  }

  async function login(phone: string, otp: string): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ phone, otp })
      .expect(201);
    return res.body.data.token as string;
  }

  beforeAll(async () => {
    pool = new Pool(contractDatabase(process.env));
    await resetTables();
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  it('allows owner to invite team member', async () => {
    await resetTables();
    const db = drizzle(pool, { schema });

    const owner = await seedMerchantWithAuth(db, {
      phone: '+989120000601',
      slug: 'team-owner',
    });

    const proPlans = await db.select().from(schema.plans).where(eq(schema.plans.code, 'pro')).limit(1);
    if (proPlans.length > 0) {
      const now = new Date();
      const end = new Date(now);
      end.setFullYear(end.getFullYear() + 1);
      await db.insert(schema.merchantSubscriptions).values({
        merchantId: owner.merchantId,
        planId: proPlans[0].id,
        status: 'ACTIVE',
        currentPeriodStart: now,
        currentPeriodEnd: end,
      });
    }

    const token = await login(owner.phone, owner.otp);

    await request(app.getHttpServer())
      .get('/api/v1/admin/team/members')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      });

    const send = jest.spyOn(SmsService.prototype, 'sendTeamInvite').mockRejectedValueOnce(new ServiceUnavailableException());
    try {
      await request(app.getHttpServer()).post('/api/v1/admin/team/invites')
        .set('Authorization', `Bearer ${token}`).send({phone:'+989000000014',role:'editor'}).expect(503);
      const pending = await db.select().from(schema.merchantInvites).where(eq(schema.merchantInvites.merchantId,owner.merchantId));
      expect(pending).toHaveLength(0);
    } finally { send.mockRestore(); }

    await request(app.getHttpServer())
      .post('/api/v1/admin/team/invites')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: '+989120000602', role: 'editor' })
      .expect(201)
      .expect((res) => {
        expect(res.body.data.phone).toBe('+989120000602');
      });
  });

  it('resolves subdomain host to merchant slug', async () => {
    await resetTables();
    const db = drizzle(pool, { schema });

    await seedMerchantWithAuth(db, {
      phone: '+989120000701',
      slug: 'sub-store',
    });

    await request(app.getHttpServer())
      .get('/api/v1/public/resolve-host')
      .query({ host: `sub-store.${process.env.BASE_DOMAIN || 'microcatalog.ir'}` })
      .expect(200)
      .expect((res) => {
        expect(res.body.data.type).toBe('subdomain');
        expect(res.body.data.slug).toBe('sub-store');
      });
  });
});
