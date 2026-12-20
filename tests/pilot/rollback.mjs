// The baseline directory must be a clean archive of the base SHA built with its own lockfile.
import { join, relative, isAbsolute, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { access, readFile, realpath } from 'node:fs/promises';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { database, fromBackend, pilotRuntime, root } from './runtime.mjs';

const db = database();
if (!db.database.startsWith('mc6_restore')) throw new Error('Use a restored disposable copy');
const { Pool } = fromBackend('pg');
const pool = new Pool(db);
const previous = join(root, 'tmp/mc-6/baseline/frontend/.next/standalone');
const oldWeb = await realpath(resolve(previous, process.env.MC_BASE_WEB_SUBDIR || 'frontend'));
const subdir = relative(await realpath(previous), oldWeb);
if (isAbsolute(subdir) || subdir.startsWith('..')) throw new Error('Unexpected base web path');
await access(join(oldWeb, 'server.js'));
const oldBuild = await readFile(join(oldWeb, '.next/BUILD_ID'), 'utf8');
const candidate = await readFile(join(root, 'frontend/.next/BUILD_ID'), 'utf8');
if (oldBuild === candidate) throw new Error('Expected two distinct frontend releases');

const processes = [];
let runtime;
let stage;
function launch(file, cwd, env) {
  const clean = { NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1' };
  for (const key of ['PATH', 'Path', 'SystemRoot', 'TEMP', 'TMP', 'HOME', 'USERPROFILE']) {
    if (process.env[key]) clean[key] = process.env[key];
  }
  const p = spawn(process.execPath, [file], {
    cwd,
    env: { ...clean, ...env },
    windowsHide: true,
    stdio: 'ignore',
  });
  processes.push(p);
}
async function stop() {
  for (const process of processes.splice(0)) {
    if (process.exitCode !== null || process.signalCode !== null) continue;
    const exited = once(process, 'exit');
    process.kill();
    await exited;
  }
}
async function snapshot() {
  const result = await pool.query('select * from order_requests order by id');
  if (result.rowCount < 2) throw new Error('Missing order history');
  return JSON.stringify(result.rows);
}
async function verify(previousVersion) {
  const paths = [
    ['/api/v1/health/live', 200],
    ['/api/v1/health/ready', 200],
    ['/admin/login', 200],
    ['/track', previousVersion ? 404 : 200],
    ['/api/v1/admin/orders', previousVersion ? 404 : 401],
  ];
  for (const [path, expected] of paths) {
    if ((await runtime.status(path)) !== expected) throw new Error('Service signature mismatch');
  }
}
try {
  stage = 'candidate before rollback';
  const original = await snapshot();
  runtime = await pilotRuntime();
  await verify(false);
  await runtime.stopChildren();
  stage = 'base release';
  launch(join(root, 'tests/pilot/previous-api.mjs'), runtime.work, {
    MC_SYNTHETIC_ONLY: 'yes',
    PGOPTIONS: '-c default_transaction_read_only=on',
    DB_HOST: db.host,
    DB_PORT: String(db.port),
    DB_USER: db.user,
    DB_PASSWORD: db.password,
    DB_NAME: db.database,
    JWT_SECRET: process.env.JWT_SECRET,
    STORAGE_PROVIDER: 'local',
    BASE_DOMAIN: '127.0.0.1',
  });
  launch(join(oldWeb, 'server.js'), oldWeb, { PORT: '38462', HOSTNAME: '127.0.0.1' });
  for (let i = 0; i < 80; i++) {
    if (processes.some((p) => p.exitCode !== null)) throw new Error('Baseline startup failed');
    if (
      (await runtime.status('/api/v1/health/live')) === 200 &&
      (await runtime.status('/admin/login')) === 200
    )
      break;
    await delay(250);
  }
  await verify(true);
  console.log(
    'PASS base release, same TLS origin, read-only API live/ready, login present and pilot routes absent',
  );
  await stop();
  stage = 'candidate after rollback';
  await runtime.boot();
  await verify(false);
  if (original !== (await snapshot())) throw new Error('Order history changed');
  console.log(
    'PASS candidate restored, protected API and tracking route present, order history identical',
  );
} catch (error) {
  console.error('FAIL', stage, error.name, error.stack?.match(/rollback\.mjs:\d+:\d+/)?.[0]);
  process.exitCode = 1;
} finally {
  await stop();
  await runtime?.close();
  await pool.end();
}
