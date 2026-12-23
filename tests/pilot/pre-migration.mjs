// Run against the seven-migration synthetic baseline before upgrading it.
import assert from 'node:assert/strict';
import { pilotRuntime } from './runtime.mjs';

const runtime = await pilotRuntime({ apiOnly: true });
try {
  assert.equal(await runtime.status('/api/v1/health/live'), 200);
  assert.equal(await runtime.status('/api/v1/health/ready'), 503);
  console.log('PASS pre-migration liveness 200, readiness 503');
} finally {
  await runtime.close();
}
