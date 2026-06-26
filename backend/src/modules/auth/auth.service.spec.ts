import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { OTP_RESEND_COOLDOWN_MS, OTP_TTL_MS } from './auth.constants';
import { DatabaseService } from '../../shared/database/database.service';
import { OtpCodeGenerator } from './otp-code.generator';
import { SmsProvider } from './sms.provider';

const createSelectLatestDb = (latest: unknown, insertValues = jest.fn()) => ({
  select: jest.fn(() => ({
    from: jest.fn(() => ({
      where: jest.fn(() => ({
        orderBy: jest.fn(() => ({
          limit: jest.fn().mockResolvedValue(latest ? [latest] : []),
        })),
      })),
    })),
  })),
  insert: jest.fn(() => ({ values: insertValues })),
});

const createService = (
  db: unknown,
  overrides: Partial<{ smsProvider: SmsProvider; clock: () => Date }> = {},
) => {
  const smsProvider = overrides.smsProvider ?? { sendOtp: jest.fn().mockResolvedValue(undefined) };
  const generateOtp = jest.fn(() => '123456');
  const otpCodeGenerator: OtpCodeGenerator = { generate: generateOtp };
  const clock = overrides.clock ?? (() => new Date('2026-06-26T12:00:00.000Z'));

  return {
    service: new AuthService(
      { getDb: () => db } as unknown as DatabaseService,
      smsProvider,
      otpCodeGenerator,
      clock,
    ),
    smsProvider,
    otpCodeGenerator,
    generateOtp,
    clock,
  };
};

describe('AuthService requestOtp', () => {
  it('enforces the resend cooldown before generating or sending a new OTP', async () => {
    const now = new Date('2026-06-26T12:00:00.000Z');
    const db = createSelectLatestDb({
      id: 'otp-1',
      phone: '+15551234567',
      createdAt: new Date(now.getTime() - OTP_RESEND_COOLDOWN_MS + 1),
    });
    const { service, smsProvider, generateOtp } = createService(db, { clock: () => now });

    await expect(service.requestOtp('+1 (555) 123-4567')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(generateOtp).not.toHaveBeenCalled();
    expect(jest.mocked(smsProvider.sendOtp)).not.toHaveBeenCalled();
  });

  it('stores a hashed challenge and sends the OTP through the provider without returning the code', async () => {
    const now = new Date('2026-06-26T12:00:00.000Z');
    const insertValues = jest.fn().mockResolvedValue(undefined);
    const db = createSelectLatestDb(undefined, insertValues);
    const { service, smsProvider } = createService(db, { clock: () => now });

    const result = await service.requestOtp('+1 (555) 123-4567');

    expect(insertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        phone: '+15551234567',
        expiresAt: new Date(now.getTime() + OTP_TTL_MS),
        maxAttempts: 5,
      }),
    );
    expect(insertValues.mock.calls[0][0].otpHash).not.toBe('123456');
    expect(jest.mocked(smsProvider.sendOtp)).toHaveBeenCalledWith({
      phone: '+15551234567',
      code: '123456',
      expiresAt: new Date(now.getTime() + OTP_TTL_MS),
    });
    expect(result).toEqual({
      expiresAt: new Date(now.getTime() + OTP_TTL_MS),
      cooldownSeconds: 60,
    });
    expect(result).not.toHaveProperty('code');
    expect(insertValues).toHaveBeenCalledWith({
      actorId: null,
      actorType: 'anonymous',
      eventType: 'auth.otp_requested',
      entityType: 'otp_challenge',
      entityId: null,
      payloadJson: {
        phoneLast4: '4567',
        expiresAt: new Date(now.getTime() + OTP_TTL_MS).toISOString(),
      },
    });
    expect(JSON.stringify(insertValues.mock.calls)).not.toContain('"code"');
  });

  it('maps SMS provider failures to a controlled service-unavailable error', async () => {
    const db = createSelectLatestDb(undefined, jest.fn().mockResolvedValue(undefined));
    const smsProvider: SmsProvider = {
      sendOtp: jest.fn().mockRejectedValue(new Error('provider down')),
    };
    const { service } = createService(db, { smsProvider });

    await expect(service.requestOtp('+15551234567')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
