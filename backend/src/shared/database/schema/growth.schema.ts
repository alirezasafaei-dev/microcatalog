import { index, pgEnum, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { merchants } from './merchants.schema';
import { users } from './users.schema';
import { memberRole } from './membership.schema';

export const inviteStatus = pgEnum('invite_status', ['pending', 'accepted', 'expired', 'revoked']);

export const domainStatus = pgEnum('domain_status', [
  'pending',
  'verified',
  'active',
  'disabled',
]);

export const merchantInvites = pgTable(
  'merchant_invites',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    merchantId: uuid('merchant_id')
      .notNull()
      .references(() => merchants.id, { onDelete: 'cascade' }),
    phone: varchar('phone', { length: 32 }).notNull(),
    role: memberRole('role').notNull().default('editor'),
    invitedByUserId: uuid('invited_by_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: inviteStatus('status').notNull().default('pending'),
    tokenHash: varchar('token_hash', { length: 128 }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    merchantPhoneIdx: index('merchant_invites_merchant_phone_idx').on(table.merchantId, table.phone),
    phoneStatusIdx: index('merchant_invites_phone_status_idx').on(table.phone, table.status),
  }),
);

export const merchantDomains = pgTable(
  'merchant_domains',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    merchantId: uuid('merchant_id')
      .notNull()
      .references(() => merchants.id, { onDelete: 'cascade' }),
    hostname: varchar('hostname', { length: 255 }).notNull().unique(),
    status: domainStatus('status').notNull().default('pending'),
    verificationToken: varchar('verification_token', { length: 64 }).notNull(),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    merchantIdx: index('merchant_domains_merchant_id_idx').on(table.merchantId),
    hostnameIdx: index('merchant_domains_hostname_idx').on(table.hostname),
  }),
);

export type MerchantInvite = typeof merchantInvites.$inferSelect;
export type MerchantDomain = typeof merchantDomains.$inferSelect;