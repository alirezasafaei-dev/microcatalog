// Production builds, synthetic data and a process-local TLS certificate. Never open a public port.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { mkdir, cp, access } from 'node:fs/promises';
import { once } from 'node:events';
import { randomBytes, createHash, X509Certificate } from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { createServer as createTcpServer } from 'node:net';
import { request } from 'node:http';
import { createServer, get } from 'node:https';
import { setTimeout as delay } from 'node:timers/promises';

export const root = fileURLToPath(new URL('../..', import.meta.url));
export const fromBackend = createRequire(join(root, 'backend/package.json'));
export const fromFrontend = createRequire(join(root, 'frontend/package.json'));

const loopback = '127.0.0.1';
const [apiPort, webPort, tlsPort] = [38461, 38462, 38463];
export const origin = 'https://' + loopback + ':' + tlsPort;
const webRoot = join(root, 'frontend/.next/standalone/frontend');
const apiEntry = join(root, 'backend/dist/main.js');

export function database() {
  const {
    DB_HOST: host,
    DB_NAME: database,
    DB_PORT,
    DB_USER: user,
    DB_PASSWORD: password,
  } = process.env;
  const port = Number(DB_PORT);
  if (
    host !== loopback ||
    !/^mc6_(e2e|restore|dryrun)(_[a-z0-9]+)?$/.test(database ?? '') ||
    !Number.isInteger(port) ||
    port < 1024 ||
    port > 65535 ||
    !user ||
    !password ||
    process.env.MC_SYNTHETIC_ONLY !== 'yes'
  ) {
    throw new Error('Requires an explicitly designated, disposable loopback test database.');
  }
  return { host, port, user, password, database, ssl: false };
}

function certificate() {
  const bundle = execFileSync(
    process.env.OPENSSL_EXE || 'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-days',
      '1',
      '-subj',
      '/CN=' + loopback,
      '-addext',
      'subjectAltName=IP:' + loopback,
      '-keyout',
      '-',
      '-out',
      '-',
    ],
    { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] },
  );
  const cert = bundle.match(/-----BEGIN CERTIFICATE-----[^]+?-----END CERTIFICATE-----/)[0];
  const key = bundle.match(
    /-----BEGIN (?:RSA )?PRIVATE KEY-----[^]+?-----END (?:RSA )?PRIVATE KEY-----/,
  )[0];
  const spki = new X509Certificate(cert).publicKey.export({ type: 'spki', format: 'der' });
  return { key, cert, pin: createHash('sha256').update(spki).digest('base64') };
}

async function ensureFree(port) {
  const test = createTcpServer();
  test.listen(port, loopback);
  await once(test, 'listening');
  await new Promise((resolve) => test.close(resolve));
}

export async function pilotRuntime({ apiOnly = false } = {}) {
  const db = database();
  const work = join(root, 'tmp/pilot', db.database);
  await mkdir(work, { recursive: true, mode: 0o700 });
  await access(apiEntry);
  if (!apiOnly) {
    await access(join(webRoot, 'server.js'));
    for (const dir of ['.next/static', 'public']) {
      await cp(join(root, 'frontend', dir), join(webRoot, dir), { recursive: true });
    }
  }

  const { key, cert, pin } = certificate();
  let dropPath;
  const server = createServer({ key, cert }, (req, res) => {
    if (req.headers.host !== new URL(origin).host || !req.url?.startsWith('/')) {
      res.writeHead(400).end();
      return;
    }
    const api = /^\/(api\/v1|uploads)\//.test(req.url);
    if (!api && apiOnly) return res.writeHead(404).end();
    const upstream = request(
      {
        host: loopback,
        port: api ? apiPort : webPort,
        path: req.url,
        method: req.method,
        headers: { ...req.headers, 'x-forwarded-for': loopback, 'x-forwarded-proto': 'https' },
      },
      (reply) => {
        if (req.method === 'POST' && req.url === dropPath && reply.statusCode === 201) {
          dropPath = undefined;
          reply.resume();
          // Simulate an upstream success whose body never reaches the browser.
          reply.on('end', () => res.writeHead(502, { 'cache-control': 'no-store' }).end());
          return;
        }
        res.writeHead(reply.statusCode, { ...reply.headers, 'x-robots-tag': 'noindex, nofollow' });
        reply.pipe(res);
      },
    );
    upstream.on('error', () => {
      if (!res.headersSent) res.writeHead(502);
      res.end();
    });
    req.pipe(upstream);
  });

  // Keep the frontend free of database credentials and inherited provider configuration.
  const common = { NODE_ENV: 'production', HOSTNAME: loopback, NEXT_TELEMETRY_DISABLED: '1' };
  for (const name of ['PATH', 'Path', 'SystemRoot', 'TEMP', 'TMP', 'HOME', 'USERPROFILE']) {
    if (process.env[name]) common[name] = process.env[name];
  }
  let output = '';
  const processes = new Set();
  function start(file, cwd, env) {
    const child = spawn(process.execPath, [file], {
      cwd,
      env: { ...common, ...env },
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', (chunk) => {
        output += chunk.toString();
      });
    }
    processes.add(child);
    return child;
  }
  async function stopChildren() {
    await Promise.all(
      [...processes].map(async (child) => {
        if (child.exitCode === null && child.signalCode === null) {
          const done = once(child, 'exit');
          child.kill();
          await done;
        }
        processes.delete(child);
      }),
    );
  }
  async function status(path) {
    return new Promise((resolve, reject) => {
      const probe = get(origin + path, { ca: cert, agent: false, timeout: 3500 }, (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode));
      });
      probe.on('timeout', () => probe.destroy(new Error('Probe timeout')));
      probe.on('error', reject);
    });
  }
  const jwt = randomBytes(48).toString('hex');
  async function boot(name = db.database, supportOperator) {
    if (!/^mc6_(e2e|restore|dryrun)(_[a-z0-9]+)?$/.test(name)) throw new Error('Invalid database');
    await ensureFree(apiPort);
    if (!apiOnly) await ensureFree(webPort);
    start(apiEntry, work, {
      PORT: String(apiPort),
      BIND_ADDRESS: loopback,
      BASE_DOMAIN: loopback,
      MC_ISOLATED: 'true',
      BASE_URL: origin,
      FRONTEND_URL: origin,
      DOKANLINK_COOKIE_SESSION: process.env.MC_SECURE_COOKIES === 'yes' ? 'true' : 'false',
      OWNER_ONLY_LAUNCH: process.env.MC_SECURE_COOKIES === 'yes' ? 'true' : 'false',
      ...(supportOperator ? { SUPPORT_OPERATOR_USER_ID: supportOperator } : {}),
      API_PREFIX: 'api/v1',
      JWT_SECRET: jwt,
      DB_HOST: loopback,
      DB_PORT: String(db.port),
      DB_NAME: name,
      DB_USER: db.user,
      DB_PASSWORD: db.password,
      DB_SSL: 'false',
      UPLOAD_DIR: 'uploads',
      STORAGE_PUBLIC_URL: origin,
      STORAGE_PROVIDER: 'local',
      PAYMENT_PROVIDER_DEFAULT: 'mock',
    });
    if (!apiOnly)
      start(join(webRoot, 'server.js'), webRoot, {
        PORT: String(webPort),
        INTERNAL_API_URL: 'http://' + loopback + ':' + apiPort + '/api/v1',
        NEXT_PUBLIC_API_URL: '/api/v1',
        NEXT_PUBLIC_BASE_DOMAIN: loopback,
      });
    for (let i = 0; i < 80; i++) {
      if ([...processes].some((child) => child.exitCode !== null))
        throw new Error('Build exited during startup');
      if (
        (await status('/api/v1/health/live')) === 200 &&
        (apiOnly || (await status('/admin/login')) === 200)
      )
        return;
      await delay(250);
    }
    throw new Error('Build failed to become live');
  }
  async function close() {
    await stopChildren();
    server.closeAllConnections();
    if (server.listening) await new Promise((resolve) => server.close(resolve));
  }
  try {
    server.listen(tlsPort, loopback);
    await once(server, 'listening');
    await boot();
    return {
      pin,
      work,
      status,
      close,
      stopChildren,
      boot,
      loseNextReceipt: (path) => {
        dropPath = '/api/v1' + path;
      },
      logsContain: (values) => values.some((value) => value && output.includes(value)),
    };
  } catch (error) {
    await close();
    throw error;
  }
}
