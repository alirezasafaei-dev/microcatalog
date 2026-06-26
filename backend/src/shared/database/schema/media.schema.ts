import {
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { merchants } from './merchants.schema';
import { products } from './catalog.schema';

export const mediaUploadStatus = pgEnum('media_upload_status', [
  'pending_upload',
  'uploaded',
  'failed',
  'expired',
]);

export const mediaObjectStatus = pgEnum('media_object_status', [
  'uploaded',
  'validated',
  'attached',
  'failed',
  'deleted',
]);

export const mediaUploadSessions = pgTable(
  'media_upload_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    merchantId: uuid('merchant_id')
      .notNull()
      .references(() => merchants.id, { onDelete: 'cascade' }),
    objectKey: text('object_key').notNull().unique(),
    mimeType: varchar('mime_type', { length: 120 }).notNull(),
    expectedSize: integer('expected_size').notNull(),
    status: mediaUploadStatus('status').notNull().default('pending_upload'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    merchantIdx: index('media_upload_sessions_merchant_id_idx').on(table.merchantId),
    statusIdx: index('media_upload_sessions_status_idx').on(table.status),
  }),
);

export const mediaObjects = pgTable(
  'media_objects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    merchantId: uuid('merchant_id')
      .notNull()
      .references(() => merchants.id, { onDelete: 'cascade' }),
    uploadSessionId: uuid('upload_session_id').references(() => mediaUploadSessions.id, {
      onDelete: 'set null',
    }),
    objectKey: text('object_key').notNull().unique(),
    mimeType: varchar('mime_type', { length: 120 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    width: integer('width'),
    height: integer('height'),
    status: mediaObjectStatus('status').notNull().default('uploaded'),
    validatedAt: timestamp('validated_at', { withTimezone: true }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    merchantIdx: index('media_objects_merchant_id_idx').on(table.merchantId),
    statusIdx: index('media_objects_status_idx').on(table.status),
  }),
);

export const productMedia = pgTable(
  'product_media',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => mediaObjects.id, { onDelete: 'cascade' }),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    productIdx: index('product_media_product_id_idx').on(table.productId),
    mediaIdx: index('product_media_media_id_idx').on(table.mediaId),
  }),
);

export type MediaUploadSession = typeof mediaUploadSessions.$inferSelect;
export type NewMediaUploadSession = typeof mediaUploadSessions.$inferInsert;
export type MediaObject = typeof mediaObjects.$inferSelect;
export type NewMediaObject = typeof mediaObjects.$inferInsert;
export type ProductMedia = typeof productMedia.$inferSelect;
export type NewProductMedia = typeof productMedia.$inferInsert;
