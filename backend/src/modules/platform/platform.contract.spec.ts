import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { sql } from 'drizzle-orm';
import * as schema from '../../shared/database/schema';
import { contractDatabase } from '../../shared/test-utils/contract-database';
import { createTestApp } from '../../shared/test-utils';
import { seedMerchantWithAuth } from '../../shared/test-utils/auth-seed';

describe('Platform API Contract', () => {
  let app: INestApplication;
  let pool: Pool;

  async function resetTables() {
    const db = drizzle(pool, { schema });
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('audit_events')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('sessions')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('otp_challenges')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('merchant_settings')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('merchant_members')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('merchants')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('users')} CASCADE;`);
  }

  async function login(phone: string, otp: string): Promise<string> {
    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ phone, otp })
      .expect(201);

    return verifyRes.body.data.token as string;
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

  it('rejects non-platform users from platform endpoints', async () => {
    await resetTables();
    const db = drizzle(pool, { schema });

    const merchant = await seedMerchantWithAuth(db, {
      phone: '+989120000301',
      slug: 'regular-store',
    });

    const token = await login(merchant.phone, merchant.otp);

    await request(app.getHttpServer())
      .get('/api/v1/platform/overview')
      .set('Authorization', `Bearer ${token}`)
      .expect(403)
      .expect((res) => {
        expect(res.body.error.code).toBe('AUTH_PLATFORM_ADMIN_REQUIRED');
      });
  });

  it('allows super_admin to view overview and manage tenants', async () => {
    await resetTables();
    const db = drizzle(pool, { schema });

    const admin = await seedMerchantWithAuth(db, {
      phone: '+989120000401',
      slug: 'platform-admin',
      platformRole: 'super_admin',
    });

    const target = await seedMerchantWithAuth(db, {
      phone: '+989120000402',
      slug: 'target-store',
    });

    const token = await login(admin.phone, admin.otp);

    await request(app.getHttpServer())
      .get('/api/v1/platform/overview')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.success).toBe(true);
        expect(res.body.data.merchants.total).toBeGreaterThanOrEqual(2);
        expect(res.body.data.revenue).toBeDefined();
      });

    await request(app.getHttpServer())
      .get('/api/v1/platform/merchants')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.data.items.length).toBeGreaterThanOrEqual(2);
      });

    await request(app.getHttpServer())
      .patch(`/api/v1/platform/merchants/${target.merchantId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'suspended' })
      .expect(200)
      .expect((res) => {
        expect(res.body.data.status).toBe('suspended');
      });

    await request(app.getHttpServer())
      .get(`/api/v1/platform/merchants/${target.merchantId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.data.merchant.status).toBe('suspended');
      });

    expect(await db.select().from(schema.auditEvents)).toContainEqual(
      expect.objectContaining({
        actorId: admin.merchantId,
        actorType: 'platform',
        entityId: target.merchantId,
        eventType: 'PLATFORM_MERCHANT_SUSPENDED',
        payloadJson: expect.objectContaining({ actorUserId: admin.userId }),
      }),
    );
  });

  it('allows super_admin to impersonate merchant owner', async () => {
    await resetTables();
    const db = drizzle(pool, { schema });

    const admin = await seedMerchantWithAuth(db, {
      phone: '+989120000501',
      slug: 'impersonator',
      platformRole: 'super_admin',
    });

    const target = await seedMerchantWithAuth(db, {
      phone: '+989120000502',
      slug: 'impersonated-store',
    });

    const token = await login(admin.phone, admin.otp);

    await request(app.getHttpServer())
      .post(`/api/v1/platform/merchants/${target.merchantId}/impersonate`)
      .set('Authorization', `Bearer ${token}`)
      .expect(201)
      .expect((res) => {
        expect(res.body.data.token).toBeDefined();
        expect(res.body.data.session.merchant.id).toBe(target.merchantId);
      });

    expect(await db.select().from(schema.auditEvents)).toContainEqual(
      expect.objectContaining({
        actorId: admin.merchantId,
        actorType: 'platform',
        entityId: target.merchantId,
        eventType: 'PLATFORM_IMPERSONATION',
        payloadJson: expect.objectContaining({ actorUserId: admin.userId }),
      }),
    );
  });
});
