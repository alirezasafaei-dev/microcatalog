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
      await this.databaseService.getDb().execute(sql`SELECT 1`);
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
