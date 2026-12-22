import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes, randomUUID } from 'node:crypto';
import { eq, inArray, sql } from 'drizzle-orm';
import request from 'supertest';
import { DatabaseService } from '../../shared/database/database.service';
import { merchants, users, otpChallenges, supportMessages } from '../../shared/database/schema';
import { createTestApp } from '../../shared/test-utils';
import { seedMerchantWithAuth } from '../../shared/test-utils/auth-seed';

describe('Private support receipt and owner inbox', () => {
  let app: INestApplication;
  let db: DatabaseService['db'];
  let owner: string;
  let other: string;
  let operator: string;
  const guest = '/api/v1/public/support';
  const admin = '/api/v1/admin/support';
  const phones = ['+989000000081', '+989000000082'];
  const api = () => request(app.getHttpServer());
  const message = () => ({
    receipt: randomBytes(16).toString('hex'),
    topic: 'catalog',
    question: 'چگونه تصویر محصول را ویرایش کنم؟',
  });
  const signIn = async (phone: string) => {
    const x = await seedMerchantWithAuth(db, { phone });
    const response = await api()
      .post('/api/v1/auth/otp/verify')
      .send({ phone, otp: x.otp })
      .expect(201);
    return { userId: x.userId, authorization: 'Bearer ' + response.body.data.token };
  };
  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(DatabaseService).getDb();
    const a = await signIn(phones[0]);
    const b = await signIn(phones[1]);
    owner = a.authorization;
    other = b.authorization;
    operator = a.userId;
    await app.close();
  });
  beforeEach(async () => {
    app = await createTestApp();
    db = app.get(DatabaseService).getDb();
    app.get(ConfigService).set('SUPPORT_OPERATOR_USER_ID', operator);
  });
  afterEach(async () => {
    await db.delete(supportMessages);
    await app.close();
  });
  afterAll(async () => {
    app = await createTestApp();
    db = app.get(DatabaseService).getDb();
    await db.delete(merchants).where(inArray(merchants.phone, phones));
    await db.delete(otpChallenges).where(inArray(otpChallenges.phone, phones));
    await db.delete(users).where(inArray(users.phone, phones));
    await app.close();
    delete process.env.SUPPORT_OPERATOR_USER_ID;
  });

  it('requires an explicitly configured operator and blocks other shop owners', async () => {
    await api().get(admin).expect(401);
    await api().get(admin).set('Authorization', other).expect(403);
    const access = await api()
      .get(admin + '/access')
      .set('Authorization', other)
      .expect(200);
    expect(access.body.data.enabled).toBe(false);
    await api()
      .patch(admin + '/' + randomUUID())
      .set('Authorization', other)
      .send({ reply: 'یک پاسخ نمونه' })
      .expect(403);
    app.get(ConfigService).set('SUPPORT_OPERATOR_USER_ID', '');
    await api().get(admin).set('Authorization', owner).expect(403);
    await api().post(guest).send(message()).expect(503);
  });

  it('accepts a safe retry, never echoes the question or receipt publicly and permits one answer', async () => {
    const body = message();
    const receipt = { receipt: body.receipt };
    const created = await api()
      .post(guest)
      .send(body)
      .expect(201)
      .expect('Cache-Control', /no-store/);
    expect(created.body.data).toEqual({ accepted: true });
    await api().post(guest).send(body).expect(201);
    await api()
      .post(guest)
      .send({ ...body, topic: 'other' })
      .expect(409);
    const list = await api().get(admin).set('Authorization', owner).expect(200);
    const rows = list.body.data.items;
    expect(rows).toHaveLength(1);
    expect(rows[0].question).toBe(body.question);
    expect(rows[0]).not.toHaveProperty('receiptDigest');
    const [persisted] = await db.select().from(supportMessages);
    expect(persisted.receiptDigest).toHaveLength(64);
    expect(persisted.receiptDigest).not.toContain(body.receipt);
    const pending = await api()
      .post(guest + '/track')
      .send(receipt)
      .expect(200);
    expect(pending.body.data).toEqual({ answeredAt: null, reply: null });
    await api()
      .post(guest + '/track')
      .send({ receipt: message().receipt })
      .expect(404);
    const reply = 'ویرایش محصول را باز کنید و تصویر را انتخاب کنید.';
    const answer = () =>
      api()
        .patch(admin + '/' + rows[0].id)
        .set('Authorization', owner)
        .send({ reply });
    const results = await Promise.all([answer(), answer()]);
    expect(results.map((x) => x.status).sort()).toEqual([200, 404]);
    const result = await api()
      .post(guest + '/track')
      .send(receipt)
      .expect(200)
      .expect('Cache-Control', /no-store/);
    expect(result.body.data).toEqual({ reply, answeredAt: expect.any(String) });
    expect((await api().get(admin).set('Authorization', owner)).body.data.items).toEqual([]);
  });

  it('rejects contact details, codes and invalid input, then throttles flood attempts', async () => {
    for (const question of [
      'short',
      'یک شماره ۰۹۰۰۰۰۰۰۰۰۱',
      'ورود من ١٢٣٤٥٦ است',
      'mail@example.invalid',
      42,
    ]) {
      await api()
        .post(guest)
        .send({ ...message(), question })
        .expect(400);
    }
    await api().post(guest).send(message()).expect(429);
    expect(await db.select().from(supportMessages)).toHaveLength(0);
    await api()
      .post(guest + '/track')
      .send({ receipt: 'bad' })
      .expect(400);
  });

  it('stops serving expired replies and cleans old records on new submissions', async () => {
    const first = message();
    await api().post(guest).send(first).expect(201);
    await db
      .update(supportMessages)
      .set({ createdAt: sql`now() - interval '31 days'` })
      .where(eq(supportMessages.topic, first.topic));
    await api()
      .post(guest + '/track')
      .send({ receipt: first.receipt })
      .expect(404);
    expect((await api().get(admin).set('Authorization', owner)).body.data.items).toEqual([]);
    await api().post(guest).send(message()).expect(201);
    expect(await db.select().from(supportMessages)).toHaveLength(1);
  });
});
