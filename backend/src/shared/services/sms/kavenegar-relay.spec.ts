import { createKavenegarRelay } from './kavenegar-relay';
import { RelaySmsProvider } from './relay-sms.provider';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const settings = {
  apiKey: 'a'.repeat(64),
  ownerPhone: '+989000000071',
  template: 'dokanlinkpilot',
};
const otp = '654321';

function accepted() {
  return Response.json({ return: { status: 200 }, entries: [{ messageid: 1, status: 5 }] });
}

async function socketTest(
  send: jest.Mock,
  exercise: (client: RelaySmsProvider) => Promise<void>,
  invitePhones: string[] = [],
  publicDailyLimit?: number,
) {
  const id = 'mc-sms-' + randomUUID();
  const socket = process.platform === 'win32' ? '\\\\.\\pipe\\' + id : join(tmpdir(), id + '.sock');
  const server = createKavenegarRelay(
    { ...settings, ...({ invitePhones, publicDailyLimit } as Record<string, unknown>) },
    send,
  );
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(socket, resolve);
  });
  try {
    await exercise(new RelaySmsProvider(socket));
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
}

describe('private Kavenegar relay', () => {
  it('requires an explicit owner and safe provider configuration', () => {
    expect(() => createKavenegarRelay({ ...settings, ownerPhone: '' })).toThrow(
      'Invalid private SMS configuration',
    );
    expect(() => createKavenegarRelay({ ...settings, apiKey: '../bad' })).toThrow(
      'Invalid private SMS configuration',
    );
  });

  it('rejects another recipient without network traffic and sends only one owner request per minute', async () => {
    const send = jest.fn(async () => accepted());
    await socketTest(send, async (client) => {
      await expect(client.sendOtp('+989000000072', otp)).rejects.toMatchObject({ status: 503 });
      expect(send).not.toHaveBeenCalled();
      await client.sendOtp('09000000071', otp);
      expect(send).toHaveBeenCalledTimes(1);
      const [url, options] = (send as jest.Mock).mock.calls[0];
      expect(new URL(url).hostname).toBe('api.kavenegar.com');
      expect(new URL(url).search).toBe('');
      expect(options.method).toBe('POST');
      expect(options.redirect).toBe('error');
      expect(Object.fromEntries(options.body)).toEqual({
        receptor: '09000000071',
        token: otp,
        template: settings.template,
        type: 'sms',
      });
      await expect(client.sendOtp(settings.ownerPhone, otp)).rejects.toMatchObject({ status: 429 });
      expect(send).toHaveBeenCalledTimes(1);
    });
  });

  it('accepts precisely an explicitly invited recipient and never sends to another number', async () => {
    const send = jest.fn<Promise<Response>, [string, RequestInit]>(async () => accepted());
    await socketTest(
      send,
      async (client) => {
        await expect(client.sendOtp('+989000000073', otp)).rejects.toMatchObject({ status: 503 });
        expect(send).not.toHaveBeenCalled();
        await client.sendOtp('+989000000072', otp);
        expect(send).toHaveBeenCalledTimes(1);
        expect(Object.fromEntries(send.mock.calls[0][1].body as URLSearchParams)).toMatchObject({
          receptor: '09000000072',
        });
        await expect(client.sendOtp(settings.ownerPhone, otp)).rejects.toMatchObject({
          status: 429,
        });
      },
      ['+989000000072'],
    );
  });
  it('public mode accepts a valid new phone but enforces the rolling daily send budget', async () => {
    const send = jest.fn<Promise<Response>, [string, RequestInit]>(async () => accepted());
    await socketTest(
      send,
      async (client) => {
        await client.sendOtp('+989000000074', otp);
        await expect(client.sendOtp('+989000000075', otp)).rejects.toMatchObject({ status: 429 });
        expect(send).toHaveBeenCalledTimes(1);
      },
      [],
      1,
    );
  });
  it.each([
    ['HTTP error', () => new Response('provider detail', { status: 418 })],
    ['provider rejection', () => Response.json({ return: { status: 424 } })],
    [
      'failed message',
      () => Response.json({ return: { status: 200 }, entries: [{ messageid: 1, status: 13 }] }),
    ],
    ['malformed response', () => new Response('not JSON')],
    [
      'transport error',
      () => {
        throw new Error('upstream private detail');
      },
    ],
  ] as const)('fails closed on %s without retry or leaking detail', async (_label, respond) => {
    const send = jest.fn<Promise<Response>, []>(async () => respond() as Response);
    await socketTest(send, async (client) => {
      await expect(client.sendOtp(settings.ownerPhone, otp)).rejects.toMatchObject({
        status: 503,
        message: 'SMS delivery is unavailable',
      });
      await expect(client.sendOtp(settings.ownerPhone, otp)).rejects.toMatchObject({ status: 429 });
      expect(send).toHaveBeenCalledTimes(1);
    });
  });
});
