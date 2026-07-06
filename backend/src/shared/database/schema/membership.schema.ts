import { index, pgEnum, pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { merchants } from './merchants.schema';
import { users } from './users.schema';

export const memberRole = pgEnum('member_role', ['owner', 'editor', 'viewer']);

export const merchantMembers = pgTable(
  'merchant_members',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    merchantId: uuid('merchant_id')
      .notNull()
      .references(() => merchants.id, { onDelete: 'cascade' }),
    role: memberRole('role').notNull().default('owner'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    userMerchantUnique: uniqueIndex('merchant_members_user_merchant_unique').on(
      table.userId,
      table.merchantId,
    ),
    userIdx: index('merchant_members_user_id_idx').on(table.userId),
    merchantIdx: index('merchant_members_merchant_id_idx').on(table.merchantId),
  }),
);

export type MerchantMember = typeof merchantMembers.$inferSelect;
export type NewMerchantMember = typeof merchantMembers.$inferInsert;