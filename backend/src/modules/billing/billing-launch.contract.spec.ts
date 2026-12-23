import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import sharp from 'sharp';
import { count, eq, sql } from 'drizzle-orm';
import * as schema from '../../shared/database/schema';
import { contractDatabase } from '../../shared/test-utils/contract-database';
import { createTestApp } from '../../shared/test-utils';
import { seedMerchantWithAuth } from '../../shared/test-utils/auth-seed';

describe('launch plan, real product API and concurrent limit', () => {
  let app: INestApplication;
  let pool: Pool;
  const old = process.env.DOKANLINK_FREE_LAUNCH_UNTIL;
  const end = new Date(Date.now() + 30 * 86400000).toISOString();
  beforeAll(async () => {
    process.env.DOKANLINK_FREE_LAUNCH_UNTIL = end;
    pool = new Pool(contractDatabase(process.env));
    app = await createTestApp();
  });
  afterAll(async () => {
    if (app) await app.close();
    if (pool) await pool.end();
    if (old === undefined) delete process.env.DOKANLINK_FREE_LAUNCH_UNTIL;
    else process.env.DOKANLINK_FREE_LAUNCH_UNTIL = old;
  });

  it('enforces 20 per merchant when two writes race, shows the same offer, and isolates shops', async () => {
    const db = drizzle(pool, { schema });
    await db.execute(sql.raw('TRUNCATE TABLE users, merchants CASCADE'));
    const a = await seedMerchantWithAuth(db, { phone: '+989000000081', slug: 'launch-a' });
    const b = await seedMerchantWithAuth(db, { phone: '+989000000082', slug: 'launch-b' });
    async function login(v: typeof a) {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify')
        .send({ phone: v.phone, otp: v.otp })
        .expect(201);
      return res.body.data.token as string;
    }
    const [ta, tb] = await Promise.all([login(a), login(b)]);
    await db.insert(schema.products).values(
      Array.from({ length: 19 }, (_, i) => ({
        merchantId: a.merchantId,
        title: 'Synthetic catalog item ' + i,
        slug: 'launch-' + i,
        priceText: '10000 IRR',
        status: 'draft' as const,
      })),
    );
    const publicPlans = await request(app.getHttpServer()).get('/api/v1/public/plans').expect(200);
    expect(publicPlans.body.data).toEqual([
      expect.objectContaining({ priceMonthlyToman: 0, productLimit: 20, launchEndsAt: end }),
    ]);
    const bill = await request(app.getHttpServer())
      .get('/api/v1/admin/billing/current')
      .set('Authorization', 'Bearer ' + ta)
      .expect(200);
    expect(bill.body.data).toMatchObject({
      plan: { priceMonthlyToman: 0, productLimit: 20 },
      usage: { productCount: 19, productLimit: 20, productsRemaining: 1 },
    });

    const create = (token: string, slug: string) =>
      request(app.getHttpServer())
        .post('/api/v1/admin/products')
        .set('Authorization', 'Bearer ' + token)
        .send({ title: 'Synthetic product', slug, priceAmount: 10000, priceCurrency: 'IRR' });
    await db.execute(
      sql.raw(
        'CREATE OR REPLACE FUNCTION launch_test_pause() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN PERFORM pg_sleep(0.4); RETURN NEW; END; $$',
      ),
    );
    await db.execute(
      sql.raw(
        'CREATE TRIGGER launch_test_overlap BEFORE INSERT ON products FOR EACH ROW EXECUTE FUNCTION launch_test_pause()',
      ),
    );
    let responses: Awaited<ReturnType<typeof create>>[];
    try {
      responses = await Promise.all([create(ta, 'race-one'), create(ta, 'race-two')]);
    } finally {
      await db.execute(sql.raw('DROP TRIGGER launch_test_overlap ON products'));
      await db.execute(sql.raw('DROP FUNCTION launch_test_pause()'));
    }
    expect(responses.map((r) => r.status).sort()).toEqual([201, 400]);
    await create(ta, 'extra').expect(400);
    await create(tb, 'race-one').expect(201);
    const [aCount] = await db
      .select({ total: count() })
      .from(schema.products)
      .where(eq(schema.products.merchantId, a.merchantId));
    const [bCount] = await db
      .select({ total: count() })
      .from(schema.products)
      .where(eq(schema.products.merchantId, b.merchantId));
    expect(aCount.total).toBe(20);
    expect(bCount.total).toBe(1);
    const [existingProduct] = await db
      .select()
      .from(schema.products)
      .where(eq(schema.products.merchantId, a.merchantId))
      .limit(1);
    const [fixtureMedia] = await db
      .insert(schema.mediaObjects)
      .values({
        merchantId: a.merchantId,
        objectKey: 'synthetic-quota-only',
        mimeType: 'image/png',
        sizeBytes: 50 * 1024 * 1024,
        status: 'uploaded',
      })
      .returning();
    try {
      const png = await sharp({
        create: { width: 2, height: 2, channels: 3, background: '#ff0000' },
      })
        .png()
        .toBuffer();
      const blocked = await request(app.getHttpServer())
        .post('/api/v1/admin/products/' + existingProduct.id + '/media')
        .set('Authorization', 'Bearer ' + ta)
        .attach('file', png, { filename: 'small.png', contentType: 'image/png' })
        .expect(400);
      expect(blocked.body.error.code).toBe('PLAN_LIMIT_EXCEEDED');
    } finally {
      await db.delete(schema.mediaObjects).where(eq(schema.mediaObjects.id, fixtureMedia.id));
    }
  });
});
