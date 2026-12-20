import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from '../../shared/database/schema';
import { eq, sql } from 'drizzle-orm';
import { StorageService } from '../../shared/services/storage/storage.service';
import { contractDatabase } from '../../shared/test-utils/contract-database';
import { createTestApp } from '../../shared/test-utils';
import { seedMerchantWithAuth } from '../../shared/test-utils/auth-seed';

describe('Product & Category API Contract', () => {
  let app: INestApplication;
  let pool: Pool;
  let authToken: string;
  let merchantId: string;
  let categoryId: string;
  let productId: string;

  beforeAll(async () => {
    pool = new Pool(contractDatabase(process.env));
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
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('merchant_members')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('merchants')} CASCADE;`);
    await db.execute(sql`TRUNCATE TABLE ${sql.identifier('users')} CASCADE;`);

    const seeded = await seedMerchantWithAuth(db, {
      phone: '+989120000099',
      displayName: 'Test Store',
      slug: 'test-store',
    });
    merchantId = seeded.merchantId;

    app = await createTestApp();

    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ phone: seeded.phone, otp: seeded.otp });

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
          expect(res.body.data.media[0].url).toBe(
            app.get(StorageService).getPublicUrl('products/test/test.jpg'),
          );
          expect(res.body.data.category?.id).toBe(categoryId);
        });
    });

    it('should not expose draft products publicly', () => {
      return request(app.getHttpServer())
        .get('/api/v1/public/products')
        .expect(200)
        .expect((res) => {
          (res.body.data.items as Array<{ status: string }>).forEach((item) => {
            expect(item.status).toBe('published');
          });
        });
    });

    it('uses a merchant-scoped URL and returns the matching store product', async () => {
      const db = drizzle(pool, { schema });
      const other = await seedMerchantWithAuth(db, {
        phone: '+989120000098',
        displayName: 'Other Store',
        slug: 'other-store',
      });
      const [otherProduct] = await db
        .insert(schema.products)
        .values({
          merchantId: other.merchantId,
          title: 'Other phone',
          slug: 'test-phone',
          priceText: '200 IRR',
          availabilityStatus: 'in_stock',
          status: 'published',
          publishedAt: new Date(),
        })
        .returning();

      await request(app.getHttpServer())
        .get('/api/v1/public/stores/test-store/products/test-phone')
        .expect(200)
        .expect((res) => {
          expect(res.body.data.id).toBe(productId);
          expect(res.body.data.merchantSlug).toBe('test-store');
          expect(res.body.data).not.toHaveProperty('phone');
        });

      await request(app.getHttpServer())
        .get('/api/v1/public/stores/other-store/products/test-phone')
        .expect(200)
        .expect((res) => {
          expect(res.body.data.id).toBe(otherProduct.id);
        });

      await request(app.getHttpServer()).get('/api/v1/public/products/test-phone').expect(404);
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/products/${otherProduct.id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ priceAmount: 999 })
        .expect(404);
      await request(app.getHttpServer())
        .post(`/api/v1/admin/products/${otherProduct.id}/media`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), {
          filename: 'sample.png',
          contentType: 'image/png',
        })
        .expect(404);
      await db
        .update(schema.merchants)
        .set({ status: 'suspended' })
        .where(eq(schema.merchants.id, other.merchantId));
      await request(app.getHttpServer())
        .get('/api/v1/public/stores/other-store/products/test-phone')
        .expect(404);
      await request(app.getHttpServer()).get('/api/v1/public/merchants/other-store').expect(404);
      const list = await request(app.getHttpServer())
        .get('/api/v1/public/products')
        .query({ merchantId: other.merchantId })
        .expect(200);
      expect(list.body.data.items).toEqual([]);
    });

    it('keeps an unavailable product visible while reporting its availability', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/products/${productId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ availabilityStatus: 'out_of_stock' })
        .expect(200);

      return request(app.getHttpServer())
        .get('/api/v1/public/stores/test-store/products/test-phone')
        .expect(200)
        .expect((res) => {
          expect(res.body.data.availabilityStatus).toBe('out_of_stock');
        });
    });

    it('serves the same correctly priced catalog item after its stock state changes', async () => {
      const admin = request(app.getHttpServer());
      await admin
        .patch(`/api/v1/admin/products/${productId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ priceAmount: 89000 })
        .expect(200);
      const detail = await admin
        .get('/api/v1/public/stores/test-store/products/test-phone')
        .expect(200);
      expect(detail.body.data).toMatchObject({
        id: productId,
        priceAmount: 89000,
        priceCurrency: 'IRR',
        availabilityStatus: 'out_of_stock',
      });
      const list = await admin.get('/api/v1/public/products').query({ merchantId }).expect(200);
      expect(list.body.data.items[0].media[0].url).toBe(
        app.get(StorageService).getPublicUrl('products/test/test.jpg'),
      );
      const panel = await admin
        .get('/api/v1/admin/products')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);
      expect(panel.body.data.items[0].availabilityStatus).toBe('out_of_stock');
      await admin
        .patch(`/api/v1/admin/products/${productId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ priceAmount: 1e15 })
        .expect(400);
    });

    it('keeps the catalog readable and lets an owner repair a legacy price without inventing a payable amount', async () => {
      const db = drizzle(pool, { schema });
      const [legacy] = await db
        .insert(schema.products)
        .values({
          merchantId,
          title: 'قدیمی',
          slug: 'legacy-price',
          status: 'published',
          priceText: 'توافقی',
        })
        .returning();
      try {
        const response = await request(app.getHttpServer())
          .get('/api/v1/public/products')
          .query({ merchantId })
          .expect(200);
        expect(response.body.data.items).toHaveLength(2);
        const owner = await request(app.getHttpServer())
          .get('/api/v1/admin/products/' + legacy.id)
          .set('Authorization', 'Bearer ' + authToken)
          .expect(200);
        expect(owner.body.data.priceAmount).toBe(0);
        await request(app.getHttpServer())
          .patch('/api/v1/admin/products/' + legacy.id)
          .set('Authorization', 'Bearer ' + authToken)
          .send({ priceAmount: 44000 })
          .expect(200);
        const repaired = await request(app.getHttpServer())
          .get('/api/v1/public/stores/test-store/products/legacy-price')
          .expect(200);
        expect(repaired.body.data.priceAmount).toBe(44000);
      } finally {
        await db.delete(schema.products).where(eq(schema.products.id, legacy.id));
      }
    });

    it('excludes suspended store categories and never inflates an empty category count', async () => {
      const db = drizzle(pool, { schema });
      const [merchant] = await db
        .select()
        .from(schema.merchants)
        .where(eq(schema.merchants.slug, 'other-store'));
      await db
        .insert(schema.categories)
        .values({ merchantId: merchant.id, slug: 'hidden', name: 'Hidden' });
      const hidden = await request(app.getHttpServer())
        .get('/api/v1/public/categories')
        .query({ merchantSlug: 'other-store' })
        .expect(200);
      expect(hidden.body.data).toEqual([]);
      const [empty] = await db
        .insert(schema.categories)
        .values({ merchantId, slug: 'empty', name: 'Empty' })
        .returning();
      const available = await request(app.getHttpServer())
        .get('/api/v1/public/categories/empty')
        .query({ merchantSlug: 'test-store' })
        .expect(200);
      expect(available.body.data).toMatchObject({ id: empty.id, productCount: 0 });
    });

    it('keeps login numbers out of catalog text, category links and public product metadata', async () => {
      const db = drizzle(pool, { schema });
      const [shop] = await db
        .select()
        .from(schema.merchants)
        .where(eq(schema.merchants.id, merchantId));
      const [cat] = await db
        .insert(schema.categories)
        .values({
          merchantId,
          slug: 'private-' + shop.phone.slice(1),
          name: 'آزمایشی ' + shop.phone,
        })
        .returning();
      const [item] = await db
        .insert(schema.products)
        .values({
          merchantId,
          slug: 'private-fields',
          categoryId: cat.id,
          title: 'کالا ' + shop.phone,
          priceText: '500 IRR',
          summary: '۰۹۱۲۰۰۰۰۰۹۹',
          description: 'تلفن ' + shop.phone,
          status: 'published',
          seo: { metaDescription: shop.phone },
          attributes: [{ key: 'text', label: 'تماس', value: shop.phone }],
        })
        .returning();
      try {
        const content = async () => {
          const api = request(app.getHttpServer());
          const results = await Promise.all([
            api.get('/api/v1/public/stores/test-store/products/private-fields').expect(200),
            api.get('/api/v1/public/products').query({ merchantId }).expect(200),
            api.get('/api/v1/public/categories').query({ merchantSlug: 'test-store' }).expect(200),
          ]);
          return JSON.stringify(results.map((r) => (r.body as { data: unknown }).data));
        };
        const data = await content();
        expect(data.includes(shop.phone.slice(-10))).toBe(false);
        expect(data.includes('۰۹۱۲۰۰۰۰۰۹۹')).toBe(false);
        const privateSlug = 'private-' + shop.phone.slice(1);
        await db
          .update(schema.products)
          .set({ slug: privateSlug })
          .where(eq(schema.products.id, item.id));
        await request(app.getHttpServer())
          .get('/api/v1/public/stores/test-store/products/' + privateSlug)
          .expect(404);
        const list = await request(app.getHttpServer())
          .get('/api/v1/public/products')
          .query({ merchantId })
          .expect(200);
        expect(JSON.stringify(list.body.data).includes(privateSlug)).toBe(false);
      } finally {
        await db.delete(schema.products).where(eq(schema.products.id, item.id));
        await db.delete(schema.categories).where(eq(schema.categories.id, cat.id));
      }
    });

    it('keeps a second member login private without suppressing a different public business number', async () => {
      const db = drizzle(pool, { schema });
      const [editor] = await db
        .insert(schema.users)
        .values({ phone: '+989000000091', displayName: 'Editor' })
        .returning();
      const publicBusiness = '+989000000092';
      await db
        .insert(schema.merchantMembers)
        .values({ merchantId, userId: editor.id, role: 'editor' });
      try {
        await db
          .update(schema.merchantSettings)
          .set({
            contactPhone: '۰۹۰۰۰۰۰۰۰۹۱',
            contactWhatsapp: '٠٩٠٠٠٠٠٠٠٩٢',
            locationLat: editor.phone,
          })
          .where(eq(schema.merchantSettings.merchantId, merchantId));
        await db
          .update(schema.products)
          .set({ summary: editor.phone })
          .where(eq(schema.products.id, productId));
        const profile = await request(app.getHttpServer())
          .get('/api/v1/public/merchants/test-store')
          .expect(200);
        expect(profile.body.data.settings.contactPhone).toBeFalsy();
        expect(profile.body.data.settings.contactWhatsapp).toBe(publicBusiness);
        expect(profile.body.data.settings.locationLat).toBeFalsy();
        const item = await request(app.getHttpServer())
          .get('/api/v1/public/stores/test-store/products/test-phone')
          .expect(200);
        expect(JSON.stringify(item.body.data).includes(editor.phone)).toBe(false);
        const privateSlug = 'private-' + editor.phone.slice(1);
        await db
          .update(schema.products)
          .set({ slug: privateSlug })
          .where(eq(schema.products.id, productId));
        await request(app.getHttpServer())
          .get('/api/v1/public/stores/test-store/products/' + privateSlug)
          .expect(404);
      } finally {
        await db
          .update(schema.products)
          .set({ slug: 'test-phone', summary: null })
          .where(eq(schema.products.id, productId));
        await db
          .update(schema.merchantSettings)
          .set({ contactPhone: null, contactWhatsapp: null, locationLat: null })
          .where(eq(schema.merchantSettings.merchantId, merchantId));
        await db.delete(schema.users).where(eq(schema.users.id, editor.id));
      }
    });

    it('does not expose a seller login through inherited data, settings or host lookup', async () => {
      const db = drizzle(pool, { schema });
      const [shop] = await db
        .select()
        .from(schema.merchants)
        .where(eq(schema.merchants.id, merchantId));
      await db
        .update(schema.merchantSettings)
        .set({
          contactPhone: '۰۹۱۲۰۰۰۰۰۹۹',
          contactWhatsapp: 'invalid',
        })
        .where(eq(schema.merchantSettings.merchantId, merchantId));
      await db
        .update(schema.merchants)
        .set({ displayName: 'فروشگاه ' + shop.phone })
        .where(eq(schema.merchants.id, merchantId));
      const profile = await request(app.getHttpServer())
        .get('/api/v1/public/merchants/test-store')
        .expect(200);
      expect(JSON.stringify(profile.body.data).includes(shop.phone)).toBe(false);
      expect(profile.body.data.settings.contactPhone).toBeFalsy();
      expect(profile.body.data.settings.contactWhatsapp).toBeFalsy();
      const slug = 'merchant-' + shop.phone.slice(1);
      await db.update(schema.merchants).set({ slug }).where(eq(schema.merchants.id, merchantId));
      await request(app.getHttpServer())
        .get('/api/v1/public/merchants/' + slug)
        .expect(404);
      const list = await request(app.getHttpServer())
        .get('/api/v1/public/products')
        .query({ merchantId })
        .expect(200);
      expect(list.body.data.items).toEqual([]);
      const host = await request(app.getHttpServer())
        .get('/api/v1/public/resolve-host')
        .query({ host: slug + '.' + (process.env.BASE_DOMAIN || 'microcatalog.ir') })
        .expect(200);
      expect(host.body.data).toBeNull();
    });

    it('refuses non-image content and does not attach it to the catalog', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/admin/products/${productId}/media`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', Buffer.from('not image data'), {
          filename: 'bad.html',
          contentType: 'image/jpeg',
        })
        .expect(400);
    });
  });
});
