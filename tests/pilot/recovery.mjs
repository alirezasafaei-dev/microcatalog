// Exercise a restored copy only. Never connect this rehearsal to a live customer database.
import { randomUUID } from 'node:crypto';
import { database, fromBackend, fromFrontend, origin, pilotRuntime } from './runtime.mjs';

const db = database();
if (!/^mc6_restore(?:_[a-z0-9]+)?$/.test(db.database))
  throw new Error('Requires a restored test copy');
const { Pool } = fromBackend('pg');
const { chromium } = fromFrontend('playwright');
const pool = new Pool(db);
let runtime;
let browser;
let stage;
let external = 0;

function requireResult(ok) {
  if (!ok) throw new Error('Check failed');
}

async function probe(page, snapshots) {
  requireResult((await runtime.status('/api/v1/health/live')) === 200);
  requireResult((await runtime.status('/api/v1/health/ready')) === 200);
  for (const { slug, tracking_code: code, status } of snapshots) {
    await page.goto(origin + '/stores/' + slug + '/products/cup');
    await page.waitForFunction(() => document.querySelector('main img')?.naturalWidth > 0);
    await page.goto(origin + '/track#' + code);
    const label = status === 'confirmed' ? 'تأیید شده' : 'رد شده';
    await page.getByText(label, { exact: true }).waitFor();
  }
}

async function submit(page, body) {
  return page.evaluate(async (payload) => {
    const response = await fetch('/api/v1/public/stores/demo-shop-b/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await response.json()).data;
    return { status: response.status, receipt: data?.trackingCode, state: data?.status };
  }, body);
}

try {
  stage = 'restore data and photos';
  const snapshots = (
    await pool.query(
      'select m.slug, r.tracking_code, r.status, r.product_id, r.price_amount from order_requests r ' +
        'join merchants m on m.id=r.merchant_id order by m.slug',
    )
  ).rows;
  requireResult(
    snapshots.length === 2 &&
      snapshots[0].slug === 'demo-shop-a' &&
      snapshots[1].slug === 'demo-shop-b' &&
      snapshots[0].status === 'confirmed' &&
      snapshots[1].status === 'rejected',
  );
  runtime = await pilotRuntime();
  browser = await chromium.launch({
    args: ['--ignore-certificate-errors-spki-list=' + runtime.pin],
  });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(12000);
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    external++;
    return route.abort();
  });
  await probe(page, snapshots);
  console.log('PASS restored database, both statuses, both photos and readiness over HTTPS');

  stage = 'reject incompatible configuration and restore known-good services';
  await runtime.stopChildren();
  await runtime.boot('mc6_dryrun');
  requireResult((await runtime.status('/api/v1/health/live')) === 200);
  requireResult((await runtime.status('/api/v1/health/ready')) === 503);
  await runtime.stopChildren();
  await runtime.boot();
  await probe(page, snapshots);
  console.log(
    'PASS rejected old schema, rolled back both services to the saved working configuration',
  );

  stage = 'post-rollback order and restart';
  const body = {
    productId: snapshots[1].product_id,
    quantity: 3,
    contactPhone: '+989000000090',
    expectedPriceAmount: Number(snapshots[1].price_amount),
    expectedPriceCurrency: 'IRR',
    idempotencyKey: randomUUID(),
  };
  const first = await submit(page, body);
  requireResult(
    first.status === 201 && first.state === 'pending' && /^[a-f0-9]{32}$/.test(first.receipt),
  );
  await runtime.stopChildren();
  await runtime.boot();
  await probe(page, snapshots);
  const retry = await submit(page, body);
  requireResult(retry.status === 201 && retry.receipt === first.receipt);
  await page.goto(origin + '/track#' + first.receipt);
  await page.reload();
  await page.getByText('در انتظار بررسی فروشنده', { exact: true }).waitFor();
  const result = await pool.query('select count(*)::int as n from order_requests');
  requireResult(result.rows[0].n === 3 && !external);
  requireResult(
    !runtime.logsContain([
      body.contactPhone,
      first.receipt,
      ...snapshots.map((row) => row.tracking_code),
    ]),
  );
  console.log(
    'PASS same HTTPS origin accepted an order, restart and retry retained exactly one new receipt',
  );
} catch (error) {
  console.error('FAIL', stage, error.name, error.stack?.match(/recovery\.mjs:\d+:\d+/)?.[0]);
  process.exitCode = 1;
} finally {
  await browser?.close();
  await runtime?.close();
  await pool.end();
}
