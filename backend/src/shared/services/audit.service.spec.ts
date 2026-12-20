import { Logger } from '@nestjs/common';
import type { DatabaseService } from '../database/database.service';
import { AuditEventType, AuditService, EntityType } from './audit.service';

it('keeps a failed audit write from leaking SQL parameters or changing the successful result', async () => {
  const values = jest.fn().mockRejectedValue(new Error('driver params private-marker'));
  const service = new AuditService({
    getDb: () => ({ insert: () => ({ values }) }),
  } as unknown as DatabaseService);
  const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  try {
    await expect(
      service.logEvent({
        actorId: crypto.randomUUID(),
        actorType: 'merchant',
        entityType: EntityType.PRODUCT,
        eventType: AuditEventType.PRODUCT_UPDATED,
        payload: { sample: 'private-marker' },
      }),
    ).resolves.toBeUndefined();
    expect(logged).toHaveBeenCalledTimes(1);
    expect(
      logged.mock.calls
        .flat()
        .map((value) => String(value))
        .join(' '),
    ).not.toContain('private-marker');
  } finally {
    logged.mockRestore();
  }
});
