import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { normalizeIranianPhone } from '../../../modules/auth/dto/normalize-phone';

const upstreamTimeout = 5000;
type PilotSettings = {
  ownerPhone: string;
  apiKey: string;
  template: string;
  invitePhones?: string[];
  publicDailyLimit?: number;
};

export function createKavenegarRelay(settings: PilotSettings, send: typeof fetch = fetch): Server {
  const ownerPhone = normalizeIranianPhone(settings.ownerPhone);
  if (
    typeof ownerPhone !== 'string' ||
    !/^\+989\d{9}$/.test(ownerPhone) ||
    !/^[a-fA-F0-9]{32,128}$/.test(settings.apiKey) ||
    !/^[a-zA-Z][a-zA-Z0-9-]{0,63}$/.test(settings.template)
  ) {
    throw new Error('Invalid private SMS configuration');
  }

  const invited = (settings.invitePhones ?? []).map(normalizeIranianPhone);
  if (
    invited.length > 100 ||
    invited.some((phone) => typeof phone !== 'string' || !/^\+989\d{9}$/.test(phone))
  ) {
    throw new Error('Invalid private SMS configuration');
  }
  const allowed = new Set([ownerPhone, ...invited]);
  const publicLimit = settings.publicDailyLimit;
  if (
    publicLimit !== undefined &&
    (!Number.isInteger(publicLimit) || publicLimit < 1 || publicLimit > 1000)
  ) {
    throw new Error('Invalid public SMS budget');
  }
  let nextAllowedAt = 0;
  let attempts: Array<{ at: number; phone: string }> = [];
  async function handle(req: IncomingMessage, res: ServerResponse) {
    const finish = (status: number) => {
      if (!res.destroyed && !res.headersSent)
        res.writeHead(status, { 'Cache-Control': 'no-store' }).end();
    };
    if (req.method !== 'POST' || req.url !== '/otp') {
      finish(404);
      return;
    }
    // The API sends a fixed-size JSON payload. Bound memory and close incomplete requests.
    let input = '';
    req.setEncoding('utf8');
    req.setTimeout(3000, () => req.destroy());
    try {
      for await (const chunk of req) {
        input += chunk;
        if (input.length > 256) {
          finish(413);
          return;
        }
      }
      const body = JSON.parse(input);
      const recipient = normalizeIranianPhone(body?.phone);
      if (
        typeof recipient !== 'string' ||
        !/^\+989\d{9}$/.test(recipient) ||
        (publicLimit === undefined && !allowed.has(recipient)) ||
        !/^[0-9]{6}$/.test(body?.otp)
      ) {
        finish(403);
        return;
      }
      const now = Date.now();
      if (publicLimit !== undefined) {
        // Bound attempted sends as well as successful requests. The API separately persists its daily cap.
        attempts = attempts.filter((item) => item.at > now - 86400000);
        const own = attempts.filter((item) => item.phone === recipient);
        const minute = attempts.filter((item) => item.at > now - 60000);
        if (
          attempts.length >= publicLimit ||
          minute.length >= 10 ||
          own.length >= 5 ||
          own.some((item) => item.at > now - 60000)
        ) {
          finish(429);
          return;
        }
        attempts.push({ at: now, phone: recipient });
      } else {
        if (now < nextAllowedAt) {
          finish(429);
          return;
        }
        nextAllowedAt = now + 60_000;
      }
      const endpoint = 'https://api.kavenegar.com/v1/' + settings.apiKey + '/verify/lookup.json';
      const reply = await send(endpoint, {
        method: 'POST',
        body: new URLSearchParams({
          receptor: '0' + recipient.slice(3),
          token: body.otp,
          template: settings.template,
          type: 'sms',
        }),
        redirect: 'error',
        signal: AbortSignal.timeout(upstreamTimeout),
      });
      if (!reply.ok) {
        await reply.body?.cancel();
        finish(503);
        return;
      }
      const result = await reply.json();
      if (
        result?.return?.status !== 200 ||
        !Array.isArray(result.entries) ||
        result.entries.length !== 1 ||
        !Number.isSafeInteger(result.entries[0]?.messageid) ||
        result.entries[0].messageid <= 0 ||
        ![1, 2, 4, 5, 10].includes(result.entries[0]?.status)
      ) {
        finish(503);
        return;
      }
      finish(204);
    } catch {
      // Never propagate upstream exceptions, request URLs, or provider response bodies.
      finish(503);
    }
  }
  return createServer({ requestTimeout: 7000, headersTimeout: 3000 }, (req, res) => {
    void handle(req, res);
  });
}

if (require.main === module) {
  try {
    if (process.env.LISTEN_PID !== String(process.pid) || process.env.LISTEN_FDS !== '1') {
      throw new Error('Missing private socket activation');
    }
    const server = createKavenegarRelay({
      ownerPhone: process.env.KAVENEGAR_OWNER_PHONE ?? '',
      apiKey: process.env.KAVENEGAR_API_KEY ?? '',
      template: process.env.KAVENEGAR_TEMPLATE ?? '',
      invitePhones: process.env.KAVENEGAR_INVITED_PHONES?.split(',') ?? [],
      publicDailyLimit:
        process.env.KAVENEGAR_PUBLIC_OTP_ENABLED === 'true'
          ? Number(process.env.KAVENEGAR_PUBLIC_OTP_DAILY_LIMIT ?? '20')
          : undefined,
    });
    server.on('error', () => process.exit(1));
    server.listen({ fd: 3 });
  } catch {
    process.exitCode = 1;
  }
}
