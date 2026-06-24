import { ServiceUnavailableException } from '@nestjs/common';
import { HealthService } from './health.service';
import { DatabaseService } from '../../shared/database/database.service';

describe('HealthService', () => {
  const execute = jest.fn();
  const databaseService = {
    getDb: jest.fn(() => ({ execute })),
  } as unknown as DatabaseService;

  let service: HealthService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new HealthService(databaseService);
  });

  it('should return live status', () => {
    expect(service.getLive()).toEqual({ status: 'ok' });
  });

  it('should return ready status when database check succeeds', async () => {
    execute.mockResolvedValueOnce([{ alive: 1 }]);

    await expect(service.getReady()).resolves.toEqual({
      status: 'ok',
      checks: {
        database: 'ok',
      },
    });
  });

  it('should fail readiness when database check fails', async () => {
    execute.mockRejectedValueOnce(new Error('database unavailable'));

    await expect(service.getReady()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
