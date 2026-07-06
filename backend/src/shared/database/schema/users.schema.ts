import { boolean, index, pgEnum, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

export const platformRole = pgEnum('platform_role', ['none', 'super_admin', 'support']);

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    phone: varchar('phone', { length: 32 }).notNull().unique(),
    displayName: varchar('display_name', { length: 120 }),
    platformRole: platformRole('platform_role').notNull().default('none'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    phoneIdx: index('users_phone_idx').on(table.phone),
  }),
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;