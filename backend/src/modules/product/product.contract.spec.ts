import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from '../../shared/database/schema';
import { sql } from 'drizzle-orm';
import { PasswordUtil } from '../../shared/utils/password.util';
import { createTestApp } from '../../shared/test-utils';

describe('Product & Category API Contract', () => {
  let app: INestApplication;
  let pool: Pool;
  let authToken: string;
  let merchantId: string;
  let categoryId: string;
  let productId: string;

  beforeAll(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
    process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';
    const dbPassword = process.env.DB_PASSWORD || 'postgres';
    const connectionString =
      process.env.DATABASE_URL ||
      `postgresql://${process.env.DB_USER || 'postgres'}:${dbPassword}@${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || '5432'}/${process.env.DB_NAME || 'app_db'}`;
    pool = new Pool({ connectionString });
    const db = drizzle(pool, { schema });

    await db.execute(
      sql`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "view_count" integer DEFAULT 0 NOT NULL`,
    );
    await db.execute(sql`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "summary" varchar(500)`);
    await db.execute(sql`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "attributes" jsonb`);
    await db.execute(sql`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "seo" jsonb`);

    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('audit_events')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('product_media')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('media_objects')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('media_upload_sessions')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('product_status_history')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('products')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('categories')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('sessions')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('otp_challenges')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('merchant_settings')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('merchants')} CASCADE;`);

    merchantId = crypto.randomUUID();
    const otpHash = await PasswordUtil.hash('123456');
    await db.insert(schema.merchants).values({
      id: merchantId,
      phone: '+989120000099',
      displayName: 'Test Store',
      slug: 'test-store',
      role: 'admin',
      status: 'active',
      isActive: true,
    });
    await db.insert(schema.otpChallenges).values({
      phone: '+989120000099',
      otpHash,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      attemptCount: 0,
      maxAttempts: 5,
    });

    app = await createTestApp();

    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ phone: '+989120000099', otp: '123456' });

    authToken = verifyRes.body.data.token;
    expect(authToken).toBeDefined();
  });

  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  describe('GET /api/v1/public/categories', () => {
    it('should return empty list when no categories exist', () => {
      return request(app.getHttpServer())
        .get('/api/v1/public/categories')
        .expect(200)
        .expect((res) => {
          expect(res.body.success).toBe(true);
          expect(res.body.data).toEqual([]);
        });
    });
  });

  describe('GET /api/v1/public/products', () => {
    it('should return empty list when no products exist', () => {
      return request(app.getHttpServer())
        .get('/api/v1/public/products')
        .expect(200)
        .expect((res) => {
          expect(res.body.success).toBe(true);
          expect(res.body.data.items).toEqual([]);
        });
    });
  });

  describe('POST /api/v1/admin/categories', () => {
    it('should reject without auth', () => {
      return request(app.getHttpServer())
        .post('/api/v1/admin/categories')
        .send({ name: 'Test', slug: 'test' })
        .expect(401);
    });

    it('should create category with valid data', () => {
      return request(app.getHttpServer())
        .post('/api/v1/admin/categories')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'موبایل', slug: 'mobile', sortOrder: 0, isActive: true })
        .expect(201)
        .expect((res) => {
          expect(res.body.success).toBe(true);
          expect(res.body.data.name).toBe('موبایل');
          expect(res.body.data.slug).toBe('mobile');
          expect(res.body.data.isActive).toBe(true);
          categoryId = res.body.data.id;
        });
    });

    it('should reject duplicate slug', () => {
      return request(app.getHttpServer())
        .post('/api/v1/admin/categories')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Duplicate', slug: 'mobile' })
        .expect(409)
        .expect((res) => {
          expect(res.body.error.code).toBe('CONFLICT');
        });
    });
  });

  describe('PATCH /api/v1/admin/categories/:id', () => {
    it('should update category name', () => {
      return request(app.getHttpServer())
        .patch(`/api/v1/admin/categories/${categoryId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'موبایل و تبلت' })
        .expect(200)
        .expect((res) => {
          expect(res.body.data.name).toBe('موبایل و تبلت');
        });
    });
  });

  describe('POST /api/v1/admin/products', () => {
    it('should reject without auth', () => {
      return request(app.getHttpServer())
        .post('/api/v1/admin/products')
        .send({ title: 'Test', slug: 'test', priceAmount: 1000, priceCurrency: 'IRR' })
        .expect(401);
    });

    it('should create product in draft state', () => {
      return request(app.getHttpServer())
        .post('/api/v1/admin/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'گوشی تست',
          slug: 'test-phone',
          description: 'محصول تستی',
          categoryId,
          priceAmount: 100000000,
          priceCurrency: 'IRR',
        })
        .expect(201)
        .expect((res) => {
          expect(res.body.success).toBe(true);
          expect(res.body.data.status).toBe('draft');
          expect(res.body.data.title).toBe('گوشی تست');
          productId = res.body.data.id;
        });
    });

    it('should reject duplicate slug', () => {
      return request(app.getHttpServer())
        .post('/api/v1/admin/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Duplicate',
          slug: 'test-phone',
          priceAmount: 1000,
          priceCurrency: 'IRR',
        })
        .expect(409);
    });

    it('should reject invalid category', () => {
      return request(app.getHttpServer())
        .post('/api/v1/admin/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'No Category',
          slug: 'no-cat',
          categoryId: '00000000-0000-0000-0000-000000000000',
          priceAmount: 1000,
          priceCurrency: 'IRR',
        })
        .expect(400);
    });
  });

  describe('GET /api/v1/admin/products', () => {
    it('should list products with pagination', () => {
      return request(app.getHttpServer())
        .get('/api/v1/admin/products')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)
        .expect((res) => {
          expect(res.body.data.items).toHaveLength(1);
          expect(res.body.data.meta.total).toBe(1);
          expect(res.body.data.meta.page).toBe(1);
        });
    });
  });

  describe('POST /api/v1/admin/products/:id/publish', () => {
    it('should reject publish without media', () => {
      return request(app.getHttpServer())
        .post(`/api/v1/admin/products/${productId}/publish`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(400)
        .expect((res) => {
          expect(res.body.error.code).toBe('VALIDATION_ERROR');
          expect(res.body.error.message).toContain('media');
        });
    });
  });

  describe('Public catalog after publish', () => {
    beforeAll(async () => {
      const db = drizzle(pool, { schema });
      const mediaId = crypto.randomUUID();
      await db.insert(schema.mediaObjects).values({
        id: mediaId,
        merchantId,
        objectKey: 'products/test/test.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 1024,
        status: 'uploaded',
      });
      await db.insert(schema.productMedia).values({
        productId,
        mediaId,
        sortOrder: 0,
      });

      await request(app.getHttpServer())
        .post(`/api/v1/admin/products/${productId}/publish`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(201);
    });

    it('it should appear in public product list', () => {
      return request(app.getHttpServer())
        .get('/api/v1/public/products')
        .expect(200)
        .expect((res) => {
          expect(res.body.data.items).toHaveLength(1);
          expect(res.body.data.items[0].title).toBe('گوشی تست');
          expect(res.body.data.items[0].status).toBe('published');
        });
    });

    it('should be accessible by slug', () => {
      return request(app.getHttpServer())
        .get('/api/v1/public/products/test-phone')
        .expect(200)
        .expect((res) => {
          expect(res.body.data.slug).toBe('test-phone');
          expect(res.body.data.priceAmount).toBe(100000000);
        });
    });

    it('should not expose draft products publicly', () => {
      return request(app.getHttpServer())
        .get('/api/v1/public/products')
        .expect(200)
        .expect((res) => {
          res.body.data.items.forEach((item: any) => {
            expect(item.status).toBe('published');
          });
        });
    });
  });
});
