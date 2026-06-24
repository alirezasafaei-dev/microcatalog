import { index, jsonb, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { merchants } from './merchants.schema';

export const auditEvents = pgTable(
  'audit_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    actorId: uuid('actor_id').references(() => merchants.id, { onDelete: 'set null' }),
    actorType: varchar('actor_type', { length: 40 }).notNull(),
    eventType: varchar('event_type', { length: 120 }).notNull(),
    entityType: varchar('entity_type', { length: 80 }).notNull(),
    entityId: uuid('entity_id'),
    payloadJson: jsonb('payload_json'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    actorIdx: index('audit_events_actor_id_idx').on(table.actorId),
    entityIdx: index('audit_events_entity_idx').on(table.entityType, table.entityId),
    createdAtIdx: index('audit_events_created_at_idx').on(table.createdAt),
  }),
);

export type AuditEvent = typeof auditEvents.$inferSelect;
export type NewAuditEvent = typeof auditEvents.$inferInsert;
