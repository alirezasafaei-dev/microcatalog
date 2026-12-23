import { sql } from 'drizzle-orm';
import { check, index, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

export const supportMessages = pgTable(
  'support_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    receiptDigest: varchar('receipt_digest', { length: 64 }).notNull().unique(),
    topic: varchar('topic', { length: 20 }).notNull(),
    question: varchar('question', { length: 1000 }).notNull(),
    reply: varchar('reply', { length: 1500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    answeredAt: timestamp('answered_at', { withTimezone: true }),
  },
  (t) => ({
    byInbox: index('support_messages_inbox_idx').on(t.answeredAt, t.createdAt, t.id),
    validTopic: check(
      'support_topic_check',
      sql`${t.topic} IN ('login','catalog','orders','privacy','other')`,
    ),
    validReply: check('support_reply_check', sql`(${t.reply} IS NULL) = (${t.answeredAt} IS NULL)`),
  }),
);
