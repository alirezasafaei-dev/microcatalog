import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../../shared/database/database.service';
import { PaymentService } from '../../shared/services/payment/payment.service';
import { BillingService } from './billing.service';

function fixture(total: number, expires: string) {
  const countQuery = {
    from: jest.fn().mockReturnThis(),
    where: jest.fn().mockResolvedValue([{ total }]),
  };
  const db = {
    getDb: jest.fn().mockReturnValue({ select: jest.fn().mockReturnValue(countQuery) }),
  };
  const payment = { resolveProvider: jest.fn() };
  const service = new BillingService(
    db as unknown as DatabaseService,
    payment as unknown as PaymentService,
    new ConfigService({ DOKANLINK_FREE_LAUNCH_UNTIL: expires, BILLING_CHECKOUT_ENABLED: 'true' }),
  );
  jest
    .spyOn(service, 'getActiveSubscription')
    .mockResolvedValue(
      null as unknown as Awaited<ReturnType<BillingService['getActiveSubscription']>>,
    );
  return { service, db, payment };
}

describe('global launch offer', () => {
  const future = '2099-01-01T00:00:00.000Z';
  it('offers exactly one free 20-product plan while active', async () => {
    const { service, db } = fixture(0, future);
    await expect(service.listPublicPlans()).resolves.toEqual([
      expect.objectContaining({ priceMonthlyToman: 0, productLimit: 20, launchEndsAt: future }),
    ]);
    expect(db.getDb).not.toHaveBeenCalled();
  });
  it('allows product 20 but not product 21', async () => {
    await expect(
      fixture(19, future).service.assertCanCreateProduct('merchant'),
    ).resolves.toBeUndefined();
    await expect(
      fixture(20, future).service.assertCanCreateProduct('merchant'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
  it('fails closed to the normal free limit when expiry passed and no active subscription exists', async () => {
    await expect(
      fixture(5, '2000-01-01T00:00:00.000Z').service.assertCanCreateProduct('merchant'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
  it('blocks checkout and payment callbacks even with an accidentally enabled checkout setting', async () => {
    const { service, db, payment } = fixture(0, future);
    await expect(service.createCheckout('merchant', 'basic', 'MOCK')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    await expect(service.handleCallback({ provider: 'MOCK' })).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(db.getDb).not.toHaveBeenCalled();
    expect(payment.resolveProvider).not.toHaveBeenCalled();
  });
});
