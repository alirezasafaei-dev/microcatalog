import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../../shared/database/database.service';
import { PaymentService } from '../../shared/services/payment/payment.service';
import { BillingService } from './billing.service';

it('rejects both payment entry points before accessing the database or provider when disabled', async () => {
  const db = { getDb: jest.fn() };
  const payment = { resolveProvider: jest.fn() };
  const service = new BillingService(
    db as unknown as DatabaseService,
    payment as unknown as PaymentService,
    new ConfigService({ BILLING_CHECKOUT_ENABLED: 'false' }),
  );
  await expect(service.createCheckout('merchant', 'basic', 'MOCK')).rejects.toBeInstanceOf(
    ServiceUnavailableException,
  );
  await expect(service.handleCallback({ provider: 'MOCK' })).rejects.toBeInstanceOf(
    ServiceUnavailableException,
  );
  expect(db.getDb).not.toHaveBeenCalled();
  expect(payment.resolveProvider).not.toHaveBeenCalled();
});
