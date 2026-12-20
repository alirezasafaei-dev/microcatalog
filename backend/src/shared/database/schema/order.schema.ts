import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { merchants } from './merchants.schema';

export const orderStatus = pgEnum('order_request_status', ['pending', 'confirmed', 'rejected']);

export const orderRequests = pgTable(
  'order_requests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    merchantId: uuid('merchant_id')
      .notNull()
      .references(() => merchants.id, { onDelete: 'cascade' }),
    // Historical snapshot. Product deletion must not erase a request or its retry identity.
    productId: uuid('product_id').notNull(),
    productTitle: varchar('product_title', { length: 180 }).notNull(),
    quantity: integer('quantity').notNull(),
    priceAmount: bigint('price_amount', { mode: 'number' }).notNull(),
    priceCurrency: varchar('price_currency', { length: 3 }).notNull(),
    contactPhone: varchar('contact_phone', { length: 13 }).notNull(),
    idempotencyKey: uuid('idempotency_key').notNull(),
    trackingCode: varchar('tracking_code', { length: 32 }).notNull().unique(),
    status: orderStatus('status').notNull().default('pending'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
  },
  (o) => ({
    uniqueIntent: uniqueIndex('order_requests_merchant_intent_idx').on(
      o.merchantId,
      o.idempotencyKey,
    ),
    byShop: index('order_requests_merchant_created_idx').on(o.merchantId, o.createdAt, o.id),
    byProduct: index('order_requests_product_created_idx').on(
      o.merchantId,
      o.productId,
      o.createdAt,
    ),
    quantityRange: check('order_requests_quantity_check', sql`${o.quantity} BETWEEN 1 AND 99`),
    priceRange: check(
      'order_requests_price_check',
      sql`${o.priceAmount} BETWEEN 1 AND 999999999999999 AND ${o.priceCurrency} = 'IRR'`,
    ),
    validContact: check('order_requests_phone_check', sql`${o.contactPhone} ~ '^[+]989[0-9]{9}$'`),
    validDecision: check(
      'order_requests_decision_check',
      sql`(${o.status} = 'pending') = (${o.decidedAt} IS NULL)`,
    ),
  }),
);

export type OrderRequest = typeof orderRequests.$inferSelect;
