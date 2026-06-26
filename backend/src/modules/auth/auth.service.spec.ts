import {
  BadRequestException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { OTP_RESEND_COOLDOWN_MS, OTP_TTL_MS, SESSION_TTL_MS } from './auth.constants';
import { DatabaseService } from '../../shared/database/database.service';
import { OtpCodeGenerator } from './otp-code.generator';
import { SmsProvider } from './sms.provider';
import { PasswordUtil } from '../../shared/utils/password.util';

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

const createSelectChain = (rows: unknown[]) => ({
  from: jest.fn(() => ({
    where: jest.fn(() => ({
      orderBy: jest.fn(() => ({
        limit: jest.fn().mockResolvedValue(rows),
      })),
      limit: jest.fn().mockResolvedValue(rows),
    })),
  })),
});

const createUpdateChain = (rows: unknown[] = []) => ({
  set: jest.fn(() => ({
    where: jest.fn(() => ({
      returning: jest.fn().mockResolvedValue(rows),
    })),
  })),
});

const createInsertChain = (insertValues: jest.Mock, returningRows: unknown[] = []) => ({
  values: insertValues.mockImplementation(() => ({
    returning: jest.fn().mockResolvedValue(returningRows),
  })),
});

describe('AuthService audit events', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('records a secret-safe login failure audit event when an OTP challenge is missing or expired', async () => {
    const insertValues = jest.fn();
    const db = {
      select: jest.fn(() => createSelectChain([])),
      insert: jest.fn(() => createInsertChain(insertValues)),
    };
    const { service } = createService(db);

    await expect(service.verifyOtp('+1 (555) 123-4567', '123456')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    expect(insertValues).toHaveBeenCalledWith({
      actorId: null,
      actorType: 'anonymous',
      eventType: 'auth.login_failed',
      entityType: 'otp_challenge',
      entityId: null,
      payloadJson: {
        phoneLast4: '4567',
        reason: 'missing_or_expired_challenge',
      },
    });
    const persistedPayload = JSON.stringify(insertValues.mock.calls);
    expect(persistedPayload).not.toContain('123456');
    expect(persistedPayload).not.toContain('token');
    expect(persistedPayload).not.toContain('code');
  });

  it('records login failure audit metadata after an invalid OTP attempt', async () => {
    const insertValues = jest.fn();
    const update = jest.fn(() => createUpdateChain());
    const db = {
      select: jest.fn(() =>
        createSelectChain([
          {
            id: '11111111-1111-1111-1111-111111111111',
            otpHash: 'stored-hash',
            attemptCount: 1,
            maxAttempts: 5,
          },
        ]),
      ),
      update,
      insert: jest.fn(() => createInsertChain(insertValues)),
    };
    jest.spyOn(PasswordUtil, 'compare').mockResolvedValue(false);
    const { service } = createService(db);

    await expect(service.verifyOtp('+1 (555) 123-4567', '000000')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    expect(update).toHaveBeenCalled();
    expect(insertValues).toHaveBeenCalledWith({
      actorId: null,
      actorType: 'anonymous',
      eventType: 'auth.login_failed',
      entityType: 'otp_challenge',
      entityId: '11111111-1111-1111-1111-111111111111',
      payloadJson: {
        phoneLast4: '4567',
        reason: 'invalid_code',
        attemptCount: 2,
      },
    });
    expect(JSON.stringify(insertValues.mock.calls)).not.toContain('000000');
  });

  it('records OTP verification and session creation audit events without persisting bearer tokens', async () => {
    const now = new Date('2026-06-26T12:00:00.000Z');
    const insertValues = jest.fn();
    const challenge = {
      id: '11111111-1111-1111-1111-111111111111',
      otpHash: 'stored-hash',
      attemptCount: 0,
      maxAttempts: 5,
    };
    const merchant = {
      id: '22222222-2222-2222-2222-222222222222',
      phone: '+15551234567',
      displayName: 'Seller 4567',
      slug: 'merchant-5551234567',
      status: 'active',
    };
    const session = {
      id: '33333333-3333-3333-3333-333333333333',
      merchantId: merchant.id,
    };
    const selectRows = [[challenge], [merchant]];
    const db = {
      select: jest.fn(() => createSelectChain(selectRows.shift() ?? [])),
      update: jest.fn(() => createUpdateChain()),
      insert: jest.fn(() => createInsertChain(insertValues, [session])),
    };
    jest.spyOn(PasswordUtil, 'compare').mockResolvedValue(true);
    const { service } = createService(db, { clock: () => now });

    const result = await service.verifyOtp('+1 (555) 123-4567', '123456');

    expect(result.token).toEqual(expect.any(String));
    expect(insertValues).toHaveBeenCalledWith({
      actorId: merchant.id,
      actorType: 'merchant',
      eventType: 'auth.otp_verified',
      entityType: 'otp_challenge',
      entityId: challenge.id,
      payloadJson: { phoneLast4: '4567' },
    });
    expect(insertValues).toHaveBeenCalledWith({
      actorId: merchant.id,
      actorType: 'merchant',
      eventType: 'auth.session_created',
      entityType: 'session',
      entityId: session.id,
      payloadJson: { expiresAt: new Date(now.getTime() + SESSION_TTL_MS).toISOString() },
    });
    expect(JSON.stringify(insertValues.mock.calls)).not.toContain(result.token);
    expect(JSON.stringify(insertValues.mock.calls)).not.toContain('123456');
  });

  it('records logout audit metadata for the revoked session without persisting the bearer token', async () => {
    const insertValues = jest.fn();
    const session = {
      id: '33333333-3333-3333-3333-333333333333',
      merchantId: '22222222-2222-2222-2222-222222222222',
    };
    const db = {
      update: jest.fn(() => createUpdateChain([session])),
      insert: jest.fn(() => createInsertChain(insertValues)),
    };
    const { service } = createService(db);

    await expect(service.logout('plain-bearer-token')).resolves.toEqual({ revoked: true });

    expect(insertValues).toHaveBeenCalledWith({
      actorId: session.merchantId,
      actorType: 'merchant',
      eventType: 'auth.logout',
      entityType: 'session',
      entityId: session.id,
      payloadJson: { revoked: true },
    });
    expect(JSON.stringify(insertValues.mock.calls)).not.toContain('plain-bearer-token');
  });
});
