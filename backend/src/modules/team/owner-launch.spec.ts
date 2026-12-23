import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../../shared/database/database.service';
import { BillingService } from '../billing/billing.service';
import { SmsService } from '../../shared/services/sms/sms.service';
import { TeamService } from './team.service';

describe('owner-only launch', () => {
  it('refuses team and domain changes before any database or external call', async () => {
    const database = { getDb: jest.fn() };
    const sms = { sendTeamInvite: jest.fn() };
    const service = new TeamService(
      database as unknown as DatabaseService,
      {} as BillingService,
      sms as unknown as SmsService,
      new ConfigService({ OWNER_ONLY_LAUNCH: 'true' }),
    );
    await expect(
      service.createInvite('merchant', 'user', 'unused', 'editor'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.createDomain('merchant', 'shop.invalid')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(service.verifyDomain('merchant', 'domain')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(service.acceptPendingInvites('user', 'unused')).resolves.toBe(0);
    expect(database.getDb).not.toHaveBeenCalled();
    expect(sms.sendTeamInvite).not.toHaveBeenCalled();
  });
});
