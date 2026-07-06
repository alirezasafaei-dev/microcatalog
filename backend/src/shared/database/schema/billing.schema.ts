import {
  index,
  integer,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { merchants } from './merchants.schema';

export const paymentProvider = pgEnum('payment_provider', ['MOCK', 'ZARINPAL']);
export const invoiceStatus = pgEnum('invoice_status', ['PENDING', 'PAID', 'FAILED']);
export const subscriptionStatus = pgEnum('subscription_status', [
  'ACTIVE',
  'PENDING',
  'PAST_DUE',
  'CANCELED',
]);

export const plans = pgTable(
  'plans',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: varchar('code', { length: 32 }).notNull().unique(),
    name: varchar('name', { length: 120 }).notNull(),
    priceMonthlyToman: integer('price_monthly_toman').notNull().default(0),
    productLimit: integer('product_limit'),
    storageLimitMb: integer('storage_limit_mb'),
    teamLimit: integer('team_limit'),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: integer('is_active').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    codeIdx: index('plans_code_idx').on(table.code),
  }),
);

export const merchantSubscriptions = pgTable(
  'merchant_subscriptions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    merchantId: uuid('merchant_id')
      .notNull()
      .references(() => merchants.id, { onDelete: 'cascade' }),
    planId: uuid('plan_id')
      .notNull()
      .references(() => plans.id, { onDelete: 'restrict' }),
    status: subscriptionStatus('status').notNull().default('ACTIVE'),
    currentPeriodStart: timestamp('current_period_start', { withTimezone: true }).notNull(),
    currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    merchantIdx: index('merchant_subscriptions_merchant_id_idx').on(table.merchantId),
    statusIdx: index('merchant_subscriptions_status_idx').on(table.status),
  }),
);

export const invoices = pgTable(
  'invoices',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    merchantId: uuid('merchant_id')
      .notNull()
      .references(() => merchants.id, { onDelete: 'cascade' }),
    planId: uuid('plan_id')
      .notNull()
      .references(() => plans.id, { onDelete: 'restrict' }),
    subscriptionId: uuid('subscription_id').references(() => merchantSubscriptions.id, {
      onDelete: 'set null',
    }),
    amountToman: integer('amount_toman').notNull(),
    status: invoiceStatus('status').notNull().default('PENDING'),
    provider: paymentProvider('provider').notNull().default('MOCK'),
    providerRef: varchar('provider_ref', { length: 128 }),
    callbackRef: varchar('callback_ref', { length: 64 }),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    merchantIdx: index('invoices_merchant_id_idx').on(table.merchantId),
    callbackRefIdx: index('invoices_callback_ref_idx').on(table.callbackRef),
  }),
);

export type Plan = typeof plans.$inferSelect;
export type MerchantSubscription = typeof merchantSubscriptions.$inferSelect;
export type Invoice = typeof invoices.$inferSelect;