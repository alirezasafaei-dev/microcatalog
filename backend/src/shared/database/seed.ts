// path: backend/src/shared/database/seed.ts
/**
 * MVP Seed script — populates the database with demo catalog data.
 * Run with: cd backend && npx ts-node src/shared/database/seed.ts
 */

import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { sql } from 'drizzle-orm';
import * as schema from './schema';
import { PasswordUtil } from '../utils/password.util';

const DEMO_PHONE = '+989120000001';
const DEMO_MERCHANT_SLUG = 'demo-store';

async function seed(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    console.error('ERROR: Cannot run seed script in production environment');
    process.exit(1);
  }

  const connectionString = process.env.DATABASE_URL ||
    `postgresql://${process.env.DB_USER || 'postgres'}:${process.env.DB_PASSWORD || 'postgres'}@${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || '5432'}/${process.env.DB_NAME || 'app_db'}`;

  const pool = new Pool({ connectionString });
  const db = drizzle(pool, { schema });

  console.log('🌱 Starting seed...');

  // Clean existing data (respect FK order)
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

  const userId = crypto.randomUUID();
  const merchantId = crypto.randomUUID();
  const otpHash = await PasswordUtil.hash('123456');

  await db.insert(schema.users).values({
    id: userId,
    phone: DEMO_PHONE,
    displayName: 'مدیر فروشگاه نمونه',
    platformRole: 'super_admin',
    isActive: true,
  });

  await db.insert(schema.merchants).values({
    id: merchantId,
    phone: DEMO_PHONE,
    displayName: 'فروشگاه نمونه',
    slug: DEMO_MERCHANT_SLUG,
    bio: 'فروشگاه نمونه برای تست کاتالوگ محصولات',
    status: 'active',
    isActive: true,
  });

  await db.insert(schema.merchantMembers).values({
    userId,
    merchantId,
    role: 'owner',
  });

  await db.insert(schema.merchantSettings).values({
    merchantId,
    theme: 'default',
    contactPhone: DEMO_PHONE,
    contactWhatsapp: '989120000001',
  });

  // Create a demo OTP challenge (valid for 5 minutes)
  await db.insert(schema.otpChallenges).values({
    phone: DEMO_PHONE,
    otpHash,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    attemptCount: 0,
    maxAttempts: 5,
  });

  // Create categories
  const categoryData = [
    { name: 'موبایل', slug: 'mobile', sortOrder: 0 },
    { name: 'لپ‌تاپ', slug: 'laptop', sortOrder: 1 },
    { name: 'لوازم جانبی', slug: 'accessories', sortOrder: 2 },
  ];

  const insertedCategories = await db.insert(schema.categories)
    .values(categoryData.map(cat => ({
      merchantId,
      name: cat.name,
      slug: cat.slug,
      sortOrder: cat.sortOrder,
      status: 'active' as const,
    })))
    .returning();

  console.log(`📁 Created ${insertedCategories.length} categories`);

  // Create products
  const productData = [
    {
      title: 'گوشی آیفون ۱۵ پرو',
      slug: 'iphone-15-pro',
      description: 'جدیدترین گوشی اپل با تراشه A17 Pro و بدنه تیتانیومی',
      priceAmount: 640000000,
      priceCurrency: 'IRR',
      categoryId: insertedCategories[0].id,
    },
    {
      title: 'گوشی سامسونگ Galaxy S24',
      slug: 'samsung-galaxy-s24',
      description: 'گوشی پرچمدار سامسونگ با قابلیت‌های هوش مصنوعی',
      priceAmount: 450000000,
      priceCurrency: 'IRR',
      categoryId: insertedCategories[0].id,
    },
    {
      title: 'مک‌بوک پرو M3',
      slug: 'macbook-pro-m3',
      description: 'لپ‌تاپ حرفه‌ای اپل با تراشه M3 و صفحه نمایش Liquid Retina XDR',
      priceAmount: 1200000000,
      priceCurrency: 'IRR',
      categoryId: insertedCategories[1].id,
    },
    {
      title: 'ایرپودز پرو ۲',
      slug: 'airpods-pro-2',
      description: 'هندزفری بی‌سیم با قابلیت حذف نویز فعال',
      priceAmount: 120000000,
      priceCurrency: 'IRR',
      categoryId: insertedCategories[2].id,
    },
  ];

  const insertedProducts = await db.insert(schema.products)
    .values(productData.map(p => ({
      merchantId,
      title: p.title,
      slug: p.slug,
      description: p.description,
      priceText: `${p.priceAmount} ${p.priceCurrency}`,
      categoryId: p.categoryId,
      status: 'published' as const,
      publishedAt: new Date(),
    })))
    .returning();

  console.log(`📦 Created ${insertedProducts.length} products`);

  // Record status history for published products
  await db.insert(schema.productStatusHistory).values(
    insertedProducts.map(p => ({
      productId: p.id,
      fromStatus: null,
      toStatus: 'published' as const,
      changedBy: merchantId,
    }))
  );

  // Create audit events
  await db.insert(schema.auditEvents).values({
    actorId: merchantId,
    actorType: 'merchant',
    eventType: 'CATEGORY_CREATED',
    entityType: 'category',
    entityId: insertedCategories[0].id,
    payloadJson: { name: 'موبایل', slug: 'mobile' },
  });

  console.log('✅ Seed completed successfully!');
  console.log('');
  console.log('📱 Demo phone: +989120000001');
  console.log('🔑 Demo OTP: 123456');
  console.log('🏪 Merchant slug: demo-store');

  await pool.end();
}

seed().catch((error) => {
  console.error('❌ Seed failed:', error);
  process.exit(1);
});
