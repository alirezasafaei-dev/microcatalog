// Load the baseline Nest module through a loopback-only, read-only host.
// Its legacy main.js has no bind-address option and must never be exposed.
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { database, root } from './runtime.mjs';

const db = database();
if (
  !db.database.startsWith('mc6_restore') ||
  process.env.PGOPTIONS !== '-c default_transaction_read_only=on'
) {
  throw new Error('Requires read-only access to the restored rehearsal copy');
}
const load = createRequire(join(root, 'tmp/mc-6/baseline/backend/package.json'));
const { NestFactory } = load('@nestjs/core');
const { AppModule } = load('./dist/app.module');
const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
app.setGlobalPrefix('api/v1');
app.use((req, res, next) => {
  if (req.method === 'GET' && /^\/api\/v1\/(health\/(live|ready)|admin\/orders)$/.test(req.url))
    next();
  else res.sendStatus(403);
});
await app.listen(38461, '127.0.0.1');
