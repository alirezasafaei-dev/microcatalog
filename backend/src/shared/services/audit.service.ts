// path: backend/src/shared/services/audit.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { auditEvents } from '../database/schema/audit.schema';
import { eq, and } from 'drizzle-orm';

export enum AuditEventType {
  // Auth events
  AUTH_OTP_REQUESTED = 'AUTH_OTP_REQUESTED',
  AUTH_OTP_VERIFIED = 'AUTH_OTP_VERIFIED',
  AUTH_SESSION_CREATED = 'AUTH_SESSION_CREATED',
  AUTH_SESSION_REVOKED = 'AUTH_SESSION_REVOKED',

  // Category events
  CATEGORY_CREATED = 'CATEGORY_CREATED',
  CATEGORY_UPDATED = 'CATEGORY_UPDATED',
  CATEGORY_DELETED = 'CATEGORY_DELETED',

  // Product events
  PRODUCT_CREATED = 'PRODUCT_CREATED',
  PRODUCT_UPDATED = 'PRODUCT_UPDATED',
  PRODUCT_PUBLISHED = 'PRODUCT_PUBLISHED',
  PRODUCT_ARCHIVED = 'PRODUCT_ARCHIVED',
  PRODUCT_DELETED = 'PRODUCT_DELETED',

  // Media events
  MEDIA_UPLOADED = 'MEDIA_UPLOADED',
  MEDIA_DELETED = 'MEDIA_DELETED',
  MEDIA_REORDERED = 'MEDIA_REORDERED',

  // Platform events
  PLATFORM_MERCHANT_SUSPENDED = 'PLATFORM_MERCHANT_SUSPENDED',
  PLATFORM_MERCHANT_ACTIVATED = 'PLATFORM_MERCHANT_ACTIVATED',
  PLATFORM_IMPERSONATION = 'PLATFORM_IMPERSONATION',
}

export enum EntityType {
  MERCHANT = 'merchant',
  CATEGORY = 'category',
  PRODUCT = 'product',
  MEDIA = 'media',
  SESSION = 'session',
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly databaseService: DatabaseService) {}

  async logEvent(params: {
    actorId: string;
    actorType: string;
    eventType: AuditEventType;
    entityType: EntityType;
    entityId?: string;
    payload?: Record<string, unknown>;
  }): Promise<void> {
    try {
      const db = this.databaseService.getDb();

      await db.insert(auditEvents).values({
        actorId: params.actorId,
        actorType: params.actorType,
        eventType: params.eventType,
        entityType: params.entityType,
        entityId: params.entityId,
        payloadJson: params.payload as any,
      });

      this.logger.log(
        `Audit event recorded: ${params.eventType} on ${params.entityType}${params.entityId ? `:${params.entityId}` : ''} by ${params.actorType}:${params.actorId}`,
      );
    } catch (error) {
      // Don't throw errors for audit logging to avoid breaking main flows
      this.logger.error('Failed to record audit event', error);
    }
  }

  async getAuditEvents(params: {
    entityType?: EntityType;
    entityId?: string;
    actorId?: string;
    limit?: number;
  }): Promise<any[]> {
    const db = this.databaseService.getDb();
    const { limit = 100 } = params;

    const conditions = [];

    if (params.entityType) {
      conditions.push(eq(auditEvents.entityType, params.entityType));
    }

    if (params.entityId) {
      conditions.push(eq(auditEvents.entityId, params.entityId));
    }

    if (params.actorId) {
      conditions.push(eq(auditEvents.actorId, params.actorId));
    }

    const events = await db
      .select()
      .from(auditEvents)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .limit(limit);

    return events.map((event) => ({
      id: event.id,
      actorId: event.actorId,
      actorType: event.actorType,
      eventType: event.eventType,
      entityType: event.entityType,
      entityId: event.entityId,
      payload: event.payloadJson,
      createdAt: event.createdAt.toISOString(),
    }));
  }
}
