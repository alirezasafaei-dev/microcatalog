import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { sql, eq, and } from 'drizzle-orm';
import * as schema from '../../shared/database/schema';
import { createTestApp } from '../../shared/test-utils';
import { seedMerchantWithAuth } from '../../shared/test-utils/auth-seed';

describe('RBAC API Contract', () => {
  let app: INestApplication;
  let pool: Pool;

  async function resetAuthTables() {
    const db = drizzle(pool, { schema });
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('sessions')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('otp_challenges')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('merchant_settings')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('merchant_members')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('merchants')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('users')} CASCADE;`);
  }

  beforeAll(async () => {
    const dbPassword = process.env.DB_PASSWORD || 'postgres';
    const connectionString =
      process.env.DATABASE_URL ||
      `postgresql://${process.env.DB_USER || 'postgres'}:${dbPassword}@${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || '5432'}/${process.env.DB_NAME || 'app_db'}`;
    pool = new Pool({ connectionString });
    await resetAuthTables();
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  it('allows the second merchant to access admin product APIs', async () => {
    await resetAuthTables();
    const db = drizzle(pool, { schema });

    await seedMerchantWithAuth(db, {
      phone: '+989120000101',
      slug: 'first-store',
    });

    const second = await seedMerchantWithAuth(db, {
      phone: '+989120000102',
      slug: 'second-store',
    });

    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ phone: second.phone, otp: second.otp })
      .expect(201);

    const token = verifyRes.body.data.token;
    expect(token).toBeDefined();
    expect(verifyRes.body.data.membership.role).toBe('owner');
    expect(verifyRes.body.data.user.platformRole).toBe('none');

    await request(app.getHttpServer())
      .get('/api/v1/admin/products')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.success).toBe(true);
        expect(Array.isArray(res.body.data.items)).toBe(true);
      });
  });

  it('rejects viewer role from admin write endpoints', async () => {
    await resetAuthTables();
    const db = drizzle(pool, { schema });

    const seeded = await seedMerchantWithAuth(db, {
      phone: '+989120000201',
      slug: 'viewer-store',
    });

    await db
      .update(schema.merchantMembers)
      .set({ role: 'viewer' })
      .where(
        and(
          eq(schema.merchantMembers.userId, seeded.userId),
          eq(schema.merchantMembers.merchantId, seeded.merchantId),
        ),
      );

    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ phone: seeded.phone, otp: seeded.otp })
      .expect(201);

    const token = verifyRes.body.data.token;
    expect(verifyRes.body.data.membership.role).toBe('viewer');

    await request(app.getHttpServer())
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Blocked', slug: 'blocked', priceAmount: 1000, priceCurrency: 'IRR' })
      .expect(403)
      .expect((res) => {
        expect(res.body.error.code).toBe('AUTH_INSUFFICIENT_ROLE');
      });
  });
});