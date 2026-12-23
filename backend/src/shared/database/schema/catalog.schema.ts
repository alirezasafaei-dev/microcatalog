import {
  index,
  uniqueIndex,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { merchants } from './merchants.schema';

export const categoryStatus = pgEnum('category_status', ['active', 'inactive']);
export const productStatus = pgEnum('product_status', ['draft', 'published', 'archived']);
export const productAvailabilityStatus = pgEnum('product_availability_status', [
  'in_stock',
  'out_of_stock',
  'preorder',
]);

export const categories = pgTable(
  'categories',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    merchantId: uuid('merchant_id')
      .notNull()
      .references(() => merchants.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).notNull(),
    slug: varchar('slug', { length: 120 }).notNull(),
    description: text('description'),
    status: categoryStatus('status').notNull().default('active'),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    merchantStatusIdx: index('categories_merchant_status_idx').on(table.merchantId, table.status),
    merchantSlugIdx: index('categories_merchant_slug_idx').on(table.merchantId, table.slug),
  }),
);

export const products = pgTable(
  'products',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    merchantId: uuid('merchant_id')
      .notNull()
      .references(() => merchants.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'set null' }),
    title: varchar('title', { length: 180 }).notNull(),
    slug: varchar('slug', { length: 180 }).notNull(),
    summary: varchar('summary', { length: 500 }),
    description: text('description'),
    priceText: varchar('price_text', { length: 80 }),
    availabilityStatus: productAvailabilityStatus('availability_status')
      .notNull()
      .default('in_stock'),
    attributes: jsonb('attributes'),
    seo: jsonb('seo'),
    status: productStatus('status').notNull().default('draft'),
    viewCount: integer('view_count').notNull().default(0),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    merchantStatusIdx: index('products_merchant_status_idx').on(table.merchantId, table.status),
    merchantSlugIdx: uniqueIndex('products_merchant_slug_idx').on(table.merchantId, table.slug),
    slugIdx: index('products_slug_idx').on(table.slug),
    categoryIdx: index('products_category_id_idx').on(table.categoryId),
  }),
);

export const productStatusHistory = pgTable(
  'product_status_history',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    fromStatus: productStatus('from_status'),
    toStatus: productStatus('to_status').notNull(),
    changedBy: uuid('changed_by').references(() => merchants.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    productIdx: index('product_status_history_product_id_idx').on(table.productId),
  }),
);

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
export type ProductStatusHistory = typeof productStatusHistory.$inferSelect;
export type NewProductStatusHistory = typeof productStatusHistory.$inferInsert;
