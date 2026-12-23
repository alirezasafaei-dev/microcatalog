import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { normalizeIranianPhone } from '../../../modules/auth/dto/normalize-phone';

const upstreamTimeout = 5000;
type PilotSettings = { ownerPhone: string; apiKey: string; template: string };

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

  const receptor = '0' + ownerPhone.slice(3);
  let nextAllowedAt = 0;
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
      if (normalizeIranianPhone(body?.phone) !== ownerPhone || !/^[0-9]{6}$/.test(body?.otp)) {
        finish(403);
        return;
      }
      if (Date.now() < nextAllowedAt) {
        finish(429);
        return;
      }
      // Also cool down failed or ambiguous upstream sends, which roll back the DB challenge.
      nextAllowedAt = Date.now() + 60_000;
      const endpoint = 'https://api.kavenegar.com/v1/' + settings.apiKey + '/verify/lookup.json';
      const reply = await send(endpoint, {
        method: 'POST',
        body: new URLSearchParams({
          receptor,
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
    });
    server.on('error', () => process.exit(1));
    server.listen({ fd: 3 });
  } catch {
    process.exitCode = 1;
  }
}
