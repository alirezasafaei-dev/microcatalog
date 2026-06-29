import {
  boolean,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const merchantStatus = pgEnum('merchant_status', ['active', 'suspended']);
export const merchantRole = pgEnum('merchant_role', ['admin', 'merchant']);

export const merchants = pgTable(
  'merchants',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    phone: varchar('phone', { length: 32 }).notNull().unique(),
    displayName: varchar('display_name', { length: 120 }).notNull(),
    slug: varchar('slug', { length: 120 }).notNull().unique(),
    bio: text('bio'),
    role: merchantRole('role').notNull().default('merchant'),
    status: merchantStatus('status').notNull().default('active'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    phoneIdx: index('merchants_phone_idx').on(table.phone),
    slugIdx: index('merchants_slug_idx').on(table.slug),
  }),
);

export const merchantSettings = pgTable('merchant_settings', {
  merchantId: uuid('merchant_id')
    .primaryKey()
    .references(() => merchants.id, { onDelete: 'cascade' }),
  theme: varchar('theme', { length: 64 }).notNull().default('default'),
  contactPhone: varchar('contact_phone', { length: 32 }),
  contactWhatsapp: varchar('contact_whatsapp', { length: 32 }),
  address: text('address'),
  locationLat: varchar('location_lat', { length: 32 }),
  locationLng: varchar('location_lng', { length: 32 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type Merchant = typeof merchants.$inferSelect;
export type NewMerchant = typeof merchants.$inferInsert;
export type MerchantSettings = typeof merchantSettings.$inferSelect;
export type NewMerchantSettings = typeof merchantSettings.$inferInsert;
