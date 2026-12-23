import { INestApplication } from '@nestjs/common';
import { randomInt, randomUUID } from 'node:crypto';
import request from 'supertest';
import { strFromU8, unzipSync } from 'fflate';
import * as pdfReport from './order-pdf';
import { eq, inArray, sql } from 'drizzle-orm';
import { DatabaseService } from '../../shared/database/database.service';
import {
  merchantMembers,
  merchants,
  orderRequests,
  otpChallenges,
  products,
  users,
} from '../../shared/database/schema';
import { createTestApp } from '../../shared/test-utils';
import { seedMerchantWithAuth } from '../../shared/test-utils/auth-seed';

describe('Order request API contract', () => {
  let app: INestApplication;
  let db: DatabaseService['db'];
  let storeA: string;
  let storeB: string;
  let tokenA: string;
  let tokenB: string;
  let productId: string;
  const slugA = 'order-a-' + randomUUID();
  const slugB = 'order-b-' + randomUUID();
  const phoneA = '+989000000061';
  const phoneB = '+989000000062';
  const buyer = '+989000000063';
  const admin = '/api/v1/admin/orders';
  const track = '/api/v1/public/orders/track';
  const submit = (slug = slugA) => '/api/v1/public/stores/' + slug + '/orders';
  const api = () => request(app.getHttpServer());
  const bearer = (token: string) => 'Bearer ' + token;
  const payload = (changes: Record<string, unknown> = {}) => ({
    quantity: 2,
    contactPhone: buyer,
    productId,
    expectedPriceAmount: 125000,
    expectedPriceCurrency: 'IRR',
    idempotencyKey: randomUUID(),
    ...changes,
  });

  async function signIn(phone: string, slug: string) {
    const seller = await seedMerchantWithAuth(db, {
      phone,
      slug,
      otp: String(randomInt(100000, 1000000)),
    });
    const result = await api()
      .post('/api/v1/auth/otp/verify')
      .send({ phone, otp: seller.otp })
      .expect(201);
    return { merchantId: seller.merchantId, token: result.body.data.token as string };
  }

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(DatabaseService).getDb();
    const a = await signIn(phoneA, slugA);
    const b = await signIn(phoneB, slugB);
    storeA = a.merchantId;
    storeB = b.merchantId;
    tokenA = a.token;
    tokenB = b.token;
    await app.close();
  });

  beforeEach(async () => {
    // Each case exercises the real request limiter with a fresh in-memory store.
    app = await createTestApp();
    db = app.get(DatabaseService).getDb();
    const [item] = await db
      .insert(products)
      .values({
        merchantId: storeA,
        slug: 'item-' + randomUUID(),
        title: 'کالای آزمایشی',
        status: 'published',
        priceText: '125000 IRR',
      })
      .returning();
    productId = item.id;
  });

  afterEach(async () => {
    // Requests intentionally survive product deletion. Do not select a previous case's receipt.
    await db.delete(orderRequests).where(inArray(orderRequests.merchantId, [storeA, storeB]));
    await db.delete(products).where(inArray(products.merchantId, [storeA, storeB]));
    await app.close();
  });

  afterAll(async () => {
    const cleanup = await createTestApp();
    const client = cleanup.get(DatabaseService).getDb();
    await client.delete(merchants).where(inArray(merchants.slug, [slugA, slugB]));
    await client.delete(otpChallenges).where(inArray(otpChallenges.phone, [phoneA, phoneB]));
    await client.delete(users).where(inArray(users.phone, [phoneA, phoneB]));
    await cleanup.close();
  });

  it('does not log SQL bind values for buyer data', async () => {
    const consoleLog = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      await db.execute(sql`SELECT ${'private-contact-marker'}::text`);
      expect(JSON.stringify(consoleLog.mock.calls).includes('private-contact-marker')).toBe(false);
    } finally {
      consoleLog.mockRestore();
    }
  });

  it('shows pending count only to the authorized store and clears it after a decision', async () => {
    const url = admin + '/pending-count';
    const pending = async (token: string) =>
      (await api().get(url).set('Authorization', bearer(token)).expect(200)).body.data as {
        pending: number;
      };
    await api().get(url).expect(401);
    expect(await pending(tokenA)).toEqual({ pending: 0 });
    await api().post(submit()).send(payload()).expect(201);
    expect(await pending(tokenA)).toEqual({ pending: 1 });
    expect(await pending(tokenB)).toEqual({ pending: 0 });
    const [row] = await db.select().from(orderRequests).where(eq(orderRequests.merchantId, storeA));
    await api()
      .patch(admin + '/' + row.id)
      .set('Authorization', bearer(tokenA))
      .send({ status: 'rejected' })
      .expect(200);
    expect(await pending(tokenA)).toEqual({ pending: 0 });
  });
  it('creates one anonymous request with a server snapshot, without reserving inventory', async () => {
    const body = payload({ contactPhone: '۰۹۰۰۰۰۰۰۰۶۳' });
    const result = await api().post(submit()).send(body).expect(201);
    expect(result.body.data).toEqual({
      trackingCode: expect.stringMatching(/^[a-f0-9]{32}$/),
      status: 'pending',
    });
    expect(result.headers['cache-control']).toContain('no-store');
    const read = await api()
      .post(track)
      .send({ trackingCode: result.body.data.trackingCode })
      .expect(200);
    expect(read.body.data).toEqual({ status: 'pending' });
    expect(read.headers['cache-control']).toContain('no-store');
    expect(JSON.stringify(read.body)).not.toContain(buyer);
    expect(JSON.stringify(read.body)).not.toContain(phoneA);
    const rows = await db.execute(
      sql`SELECT quantity, contact_phone, price_amount::text, price_currency, status FROM order_requests WHERE product_id = ${productId}`,
    );
    expect(rows.rows).toEqual([
      {
        quantity: 2,
        contact_phone: buyer,
        price_amount: '125000',
        price_currency: 'IRR',
        status: 'pending',
      },
    ]);
    const [after] = await db.select().from(products).where(eq(products.id, productId));
    expect(after.status).toBe('published');
    await api()
      .post(submit())
      .send(payload({ contactPhone: '٠٩٠٠٠٠٠٠٠٦٤' }))
      .expect(201);
  });

  it('rejects forged fields, malformed values, missing contacts and invalid counts', async () => {
    for (const bad of [
      { priceAmount: 1 },
      { merchantId: storeB },
      { contactPhone: '' },
      { contactPhone: 'test' },
      { quantity: 0 },
      { quantity: -1 },
      { quantity: true },
      { quantity: 100 },
      { quantity: 1.5 },
      { idempotencyKey: 'short' },
      { expectedPriceCurrency: 'USD' },
      { productId: 'invalid' },
    ]) {
      await api().post(submit()).send(payload(bad)).expect(400);
    }
  });

  it('rejects products hidden because their URL contains a private seller login', async () => {
    await db
      .update(products)
      .set({ slug: 'item-' + phoneA.slice(1) })
      .where(eq(products.id, productId));
    await api().post(submit()).send(payload()).expect(404);
  });

  it('limits public attempts, including malformed ones, with a specific error', async () => {
    for (let i = 0; i < 12; i++) await api().post(submit()).send({}).expect(400);
    const response = await api().post(submit()).send(payload()).expect(429);
    expect(response.body.error.code).toBe('RATE_LIMITED');
    expect(response.headers['retry-after']).toBeDefined();
  });

  it('rejects mismatched, unpublished and inactive shops and unpublished or unavailable products', async () => {
    await api().post(submit(slugB)).send(payload()).expect(404);
    await api().post(submit('missing')).send(payload()).expect(404);
    await db.update(merchants).set({ isActive: false }).where(eq(merchants.id, storeA));
    try {
      await api().post(submit()).send(payload()).expect(404);
      await db
        .update(merchants)
        .set({ isActive: true, status: 'suspended' })
        .where(eq(merchants.id, storeA));
      await api().post(submit()).send(payload()).expect(404);
    } finally {
      await db
        .update(merchants)
        .set({ isActive: true, status: 'active' })
        .where(eq(merchants.id, storeA));
    }
    for (const status of ['draft', 'archived'] as const) {
      await db.update(products).set({ status }).where(eq(products.id, productId));
      await api().post(submit()).send(payload()).expect(404);
    }
    for (const state of ['out_of_stock', 'preorder']) {
      await db.execute(
        sql`UPDATE products SET status='published', availability_status=${state} WHERE id=${productId}`,
      );
      const result = await api().post(submit()).send(payload()).expect(409);
      expect(result.body.error.code).toBe('PRODUCT_UNAVAILABLE');
    }
    const rows = await db.execute(sql`SELECT id FROM order_requests WHERE product_id=${productId}`);
    expect(rows.rows).toHaveLength(0);
  });

  it('requires explicit acceptance of new prices and rejects invalid stored prices', async () => {
    const intent = payload();
    for (const value of ['not priced', '1.5 IRR', '5 USD', '0 IRR', null]) {
      await db.update(products).set({ priceText: value }).where(eq(products.id, productId));
      const unavailable = await api().post(submit()).send(intent).expect(409);
      expect(unavailable.body.error.code).toBe('PRODUCT_UNAVAILABLE');
    }
    await db.update(products).set({ priceText: '130000 IRR' }).where(eq(products.id, productId));
    const stale = await api().post(submit()).send(intent).expect(409);
    expect(stale.body.error.code).toBe('PRICE_CHANGED');
    await api()
      .post(submit())
      .send({ ...intent, expectedPriceAmount: 130000 })
      .expect(201);
    await db.update(products).set({ priceText: '150000 IRR' }).where(eq(products.id, productId));
    const rows = await db.execute(
      sql`SELECT price_amount::text FROM order_requests WHERE product_id = ${productId}`,
    );
    expect(rows.rows).toEqual([{ price_amount: '130000' }]);
  });

  it('serializes concurrent retries and rejects key reuse for a different request', async () => {
    const body = payload();
    const replies = await Promise.all(
      Array.from({ length: 4 }, () => api().post(submit()).send(body).expect(201)),
    );
    const code = replies[0].body.data.trackingCode as string;
    expect(new Set(replies.map((r) => String(r.body.data.trackingCode))).size).toBe(1);
    const conflict = await api()
      .post(submit())
      .send({ ...body, quantity: 3 })
      .expect(409);
    expect(conflict.body.error.code).toBe('IDEMPOTENCY_CONFLICT');
    const duplicate = await api().post(submit()).send(payload()).expect(409);
    expect(duplicate.body.error.code).toBe('DUPLICATE_REQUEST');
    expect(JSON.stringify(duplicate.body)).not.toContain(code);
    await db.delete(products).where(eq(products.id, productId));
    const retry = await api().post(submit()).send(body).expect(201);
    expect(retry.body.data.trackingCode).toBe(code);
    const rows = await db.execute(sql`SELECT id FROM order_requests WHERE product_id=${productId}`);
    expect(rows.rows).toHaveLength(1);
  });

  it('does not disclose a receipt to concurrent submissions with new keys', async () => {
    const replies = await Promise.all([
      api().post(submit()).send(payload()),
      api().post(submit()).send(payload()),
    ]);
    expect(replies.map((r) => r.status).sort()).toEqual([201, 409]);
    const rows = await db.execute(sql`SELECT id FROM order_requests WHERE product_id=${productId}`);
    expect(rows.rows).toHaveLength(1);
  });

  it('paginates only this shop’s requests by creation time, even after deleting the product', async () => {
    // Use fixed, distinct instants so wall-clock drift cannot change which page we expect.
    for (const [quantity, when] of [
      [3, '2026-02-02T00:00:00Z'],
      [4, '2026-02-01T00:00:00Z'],
    ] as const) {
      const intent = payload({ quantity });
      await api().post(submit()).send(intent).expect(201);
      await db
        .update(orderRequests)
        .set({ createdAt: new Date(when) })
        .where(eq(orderRequests.idempotencyKey, intent.idempotencyKey));
    }
    await db.delete(products).where(eq(products.id, productId));
    for (const page of [1, 2]) {
      const result = await api()
        .get(admin + '?limit=1&page=' + page)
        .set('Authorization', bearer(tokenA))
        .expect(200);
      expect(result.body.data.meta).toEqual({ page, pageSize: 1, total: 2, totalPages: 2 });
      expect(result.body.data.items).toHaveLength(1);
      expect(result.body.data.items[0].quantity).toBe(page === 1 ? 3 : 4);
    }
    const other = await api().get(admin).set('Authorization', bearer(tokenB)).expect(200);
    expect(other.body.data.meta.total).toBe(0);
  });

  it('isolates panel, decisions and CSV, preserves a safe title snapshot and prevents status reversal', async () => {
    const title = '  =1+1,"عنوان"\r\nجزئیات';
    await db.update(products).set({ title }).where(eq(products.id, productId));
    const receipt = await api().post(submit()).send(payload()).expect(201);
    await db.update(products).set({ title: 'ویرایش شده' }).where(eq(products.id, productId));
    await api().get(admin).expect(401);
    await api()
      .get(admin + '/export.csv')
      .expect(401);
    const panel = await api()
      .get(admin + '?page=1&limit=1')
      .set('Authorization', bearer(tokenA))
      .expect(200);
    expect(panel.headers['cache-control']).toContain('no-store');
    expect(panel.body.data.meta.total).toBe(1);
    const item = panel.body.data.items[0];
    expect(item).toMatchObject({
      productTitle: title,
      status: 'pending',
      quantity: 2,
      contactPhone: buyer,
      priceAmount: 125000,
      priceCurrency: 'IRR',
    });
    expect(item).not.toHaveProperty('idempotencyKey');
    expect(item).not.toHaveProperty('trackingCode');
    await api()
      .get(admin + '?merchantId=' + storeA)
      .set('Authorization', bearer(tokenB))
      .expect(400);
    const other = await api().get(admin).set('Authorization', bearer(tokenB)).expect(200);
    expect(other.body.data.items).toEqual([]);
    const path = admin + '/' + String(item.id);
    await api()
      .patch(path)
      .set('Authorization', bearer(tokenB))
      .send({ status: 'confirmed' })
      .expect(404);
    await api()
      .patch(path)
      .set('Authorization', bearer(tokenA))
      .send({ status: 'pending' })
      .expect(400);
    await api()
      .patch(path)
      .set('Authorization', bearer(tokenA))
      .send({ status: 'confirmed' })
      .expect(200);
    await api()
      .patch(path)
      .set('Authorization', bearer(tokenA))
      .send({ status: 'rejected' })
      .expect(409);
    const tracking = await api()
      .post(track)
      .send({ trackingCode: receipt.body.data.trackingCode })
      .expect(200);
    expect(tracking.body.data).toEqual({ status: 'confirmed' });
    const csv = await api()
      .get(admin + '/export.csv')
      .set('Authorization', bearer(tokenA))
      .expect(200);
    expect(csv.headers['content-type']).toMatch(/^text\/csv/);
    expect(csv.headers['content-disposition']).toContain('attachment');
    expect(csv.headers['cache-control']).toContain('no-store');
    expect(csv.text).toContain('"\'  =1+1,""عنوان""');
    expect(csv.text).toContain('"\'' + buyer + '"');
    expect(csv.text).not.toContain(receipt.body.data.trackingCode);
    const otherCsv = await api()
      .get(admin + '/export.csv')
      .set('Authorization', bearer(tokenB))
      .expect(200);
    expect(otherCsv.text).not.toContain(buyer);
    expect(otherCsv.text).not.toContain('عنوان');
  });

  it('scopes both downloadable reports to the signed-in shop and omits the guest receipt', async () => {
    const made = await api().post(submit()).send(payload()).expect(201);
    const pdf = jest.spyOn(pdfReport, 'ordersPdf');
    try {
      for (const ext of ['pdf', 'xlsx']) {
        const path = admin + '/export.' + ext;
        await api().get(path).expect(401);
        for (const token of [tokenA, tokenB]) {
          const result = await api()
            .get(path)
            .set('Authorization', bearer(token))
            .buffer(true)
            .parse((res, done) => {
              const chunks: Buffer[] = [];
              res.on('data', (data: Buffer) => chunks.push(data));
              res.on('end', () => done(null, Buffer.concat(chunks)));
              res.on('error', done);
            })
            .expect(200);
          expect(result.headers['cache-control']).toContain('private, no-store');
          expect(result.headers['content-disposition']).toContain(
            'attachment; filename="dokanlink-orders.' + ext + '"',
          );
          const file = result.body as Buffer;
          if (ext === 'pdf') {
            expect(result.headers['content-type']).toMatch(/^application\/pdf/);
            expect(file.subarray(0, 5).toString()).toBe('%PDF-');
            const input = pdf.mock.calls[pdf.mock.calls.length - 1][0];
            expect(input).toHaveLength(token === tokenA ? 1 : 0);
            expect(JSON.stringify(input)).not.toContain(made.body.data.trackingCode);
          } else {
            expect(result.headers['content-type']).toContain('spreadsheetml.sheet');
            const sheet = strFromU8(unzipSync(file)['xl/worksheets/sheet1.xml']);
            expect(sheet.includes(buyer.replace('+98', '0'))).toBe(token === tokenA);
            expect(sheet.includes('کالای آزمایشی')).toBe(token === tokenA);
            expect(sheet).not.toContain(made.body.data.trackingCode);
          }
        }
      }
    } finally {
      pdf.mockRestore();
    }
  });

  it('allows only one terminal decision and blocks revoked and view-only access', async () => {
    const result = await api().post(submit()).send(payload()).expect(201);
    const panel = await api().get(admin).set('Authorization', bearer(tokenA)).expect(200);
    expect(panel.body.data.items).toHaveLength(1);
    const path = admin + '/' + String(panel.body.data.items[0].id);
    const changes = await Promise.all(
      ['rejected', 'confirmed'].map((status) =>
        api().patch(path).set('Authorization', bearer(tokenA)).send({ status }),
      ),
    );
    expect(changes.map((r) => r.status).sort()).toEqual([200, 409]);
    const receipt = await api()
      .post(track)
      .send({ trackingCode: result.body.data.trackingCode })
      .expect(200);
    expect(receipt.body.data.status).toBe(changes.find((r) => r.status === 200)?.body.data.status);
    await db
      .update(merchantMembers)
      .set({ role: 'viewer' })
      .where(eq(merchantMembers.merchantId, storeB));
    await api().get(admin).set('Authorization', bearer(tokenB)).expect(403);
    await api()
      .get(admin + '/export.csv')
      .set('Authorization', bearer(tokenB))
      .expect(403);
    for (const ext of ['pdf', 'xlsx']) {
      await api()
        .get(admin + '/export.' + ext)
        .set('Authorization', bearer(tokenB))
        .expect(403);
    }
    await db.delete(merchantMembers).where(eq(merchantMembers.merchantId, storeB));
    await api().get(admin).set('Authorization', bearer(tokenB)).expect(401);
  });

  it('keeps internal failures private and does not return a false success after a failed insert', async () => {
    await db.execute(sql`CREATE OR REPLACE FUNCTION mc6_deny_insert() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'sensitive-test-detail'; END $$`);
    await db.execute(
      sql`CREATE TRIGGER mc6_fail BEFORE INSERT ON order_requests FOR EACH ROW EXECUTE FUNCTION mc6_deny_insert()`,
    );
    const intent = payload();
    try {
      const result = await api().post(submit()).send(intent).expect(500);
      expect(result.body.success).toBe(false);
      expect(JSON.stringify(result.body)).not.toMatch(
        /sensitive-test-detail|insert into|9000000063/i,
      );
    } finally {
      await db.execute(
        sql`DROP TRIGGER mc6_fail ON order_requests; DROP FUNCTION mc6_deny_insert()`,
      );
    }
    await api().post(submit()).send(intent).expect(201);
    const rows = await db.execute(sql`SELECT id FROM order_requests WHERE product_id=${productId}`);
    expect(rows.rows).toHaveLength(1);
  });

  it('never accepts a sequential ID for tracking and returns no customer or merchant details on a miss', async () => {
    await api().post(track).send({ trackingCode: '1' }).expect(400);
    const miss = await api()
      .post(track)
      .send({ trackingCode: randomUUID().replace(/-/g, '') })
      .expect(404);
    expect(miss.body.error.code).toBe('NOT_FOUND');
    expect(JSON.stringify(miss.body)).not.toContain(phoneA);
  });
});
