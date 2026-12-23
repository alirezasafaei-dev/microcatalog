import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../../shared/database/database.service';
import { HealthLiveResponse, HealthReadyResponse } from './health.types';

@Injectable()
export class HealthService {
  constructor(private readonly databaseService: DatabaseService) {}

  getLive(): HealthLiveResponse {
    return { status: 'ok' };
  }

  async getReady(): Promise<HealthReadyResponse> {
    try {
      // Verify required columns without reading customer content.
      await this.databaseService.getDb().execute(sql`
        SELECT p.availability_status, r.tracking_code, r.idempotency_key, r.status, s.receipt_digest, s.answered_at, otp.purpose
        FROM products p JOIN order_requests r ON r.product_id = p.id
        CROSS JOIN support_messages s
        CROSS JOIN otp_challenges otp
        LIMIT 0
      `);
    } catch {
      throw new ServiceUnavailableException({
        code: 'SERVICE_UNAVAILABLE',
        message: 'Service is not ready',
        checks: {
          database: 'failed',
        },
      });
    }

    return {
      status: 'ok',
      checks: {
        database: 'ok',
      },
    };
  }
}
