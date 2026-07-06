import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from '../../shared/database/schema';
import { sql } from 'drizzle-orm';
import { createTestApp } from '../../shared/test-utils';

describe('Auth API Contract', () => {
  let app: INestApplication;
  let pool: Pool;

  beforeAll(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
    process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';
    const dbPassword = process.env.DB_PASSWORD || 'postgres';
    const connectionString = process.env.DATABASE_URL ||
      `postgresql://${process.env.DB_USER || 'postgres'}:${dbPassword}@${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || '5432'}/${process.env.DB_NAME || 'app_db'}`;
    pool = new Pool({ connectionString });
    const db = drizzle(pool, { schema });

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

    it('should accept valid international phone', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/otp/request')
        .send({ phone: '+989120000001' })
        .expect(201)
        .expect((res) => {
          expect(res.body.success).toBe(true);
          expect(res.body.data.success).toBe(true);
          expect(res.body.data.message).toBe('OTP sent successfully');
          expect(res.body.data).not.toHaveProperty('otp');
        });
    });

    it('should enforce resend cooldown', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/request')
        .send({ phone: '+989120000002' })
        .expect(201);

      return request(app.getHttpServer())
        .post('/api/v1/auth/otp/request')
        .send({ phone: '+989120000002' })
        .expect(400)
        .expect((res) => {
          expect(res.body.error.code).toBe('OTP_RATE_LIMITED');
        });
    });
  });

  describe('POST /api/v1/auth/otp/verify', () => {
    it('should reject invalid OTP', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/request')
        .send({ phone: '+989120000003' })
        .expect(201);

      return request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify')
        .send({ phone: '+989120000003', otp: '000000' })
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

  describe('DELETE /api/v1/auth/session', () => {
    it('should reject without auth token', () => {
      return request(app.getHttpServer())
        .delete('/api/v1/auth/session')
        .expect(401);
    });
  });
});
