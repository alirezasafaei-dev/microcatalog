// Use the member code issuer with in-memory delivery to a synthetic browser. No SMS or OTP logs.
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { database, fromBackend, fromFrontend, origin, pilotRuntime } from './runtime.mjs';

const { chromium } = fromFrontend('playwright');
const { Pool } = fromBackend('pg');
const { drizzle } = fromBackend('drizzle-orm/node-postgres');
const sharp = fromBackend('sharp');
const { unzipSync, strFromU8 } = fromBackend('fflate');
const { issueMemberCode } = fromBackend('./dist/modules/auth/member-code');
const { seedMerchant } = fromBackend('./dist/shared/test-utils/auth-seed');
const pool = new Pool(database());
const db = drizzle(pool);
let runtime;
let browser;
let stage;
let external = 0;
const privateValues = [];
const httpFailures = [];
const pageErrors = [];

function check(ok, label) {
  if (!ok) throw new Error(label);
}

function step(label) {
  stage = label;
  console.log('RUN', stage);
}

const button = (page, name) => page.getByRole('button', { name, exact: true });
const text = (page, label) => page.getByText(label, { exact: true }).first().waitFor();
const go = (page, path) => page.goto(origin + path, { waitUntil: 'domcontentloaded' });
const submit = (page) => page.locator('form button[type=submit]').click();
const digits = (value) => String(value).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
const price = (amount) => new Intl.NumberFormat('fa-IR').format(amount);

async function newPage(mobileWidth) {
  const context = await browser.newContext({
    locale: 'fa-IR',
    serviceWorkers: 'block',
    viewport: mobileWidth ? { width: mobileWidth, height: 844 } : { width: 1440, height: 960 },
    isMobile: Boolean(mobileWidth),
    hasTouch: Boolean(mobileWidth),
  });
  await context.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    external++;
    return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on('dialog', (dialog) => dialog.accept());
  page.on('pageerror', (err) => pageErrors.push(err.name));
  page.on('response', (res) => {
    if (res.status() >= 400) {
      // Error diagnostics must never include query values, contact, OTP, session or tracking code.
      const suffix = new URL(res.url()).pathname.split('/').pop();
      httpFailures.push([
        res.status(),
        new URL(res.url()).pathname.startsWith('/api/') ? 'api' : 'web',
        /^[a-z-]{1,18}$/.test(suffix) ? suffix : 'resource',
      ]);
    }
  });
  return page;
}

async function api(page, path, method = 'GET', body) {
  return page.evaluate(
    async ({ path, method, body }) => {
      const headers = { 'content-type': 'application/json' };
      const token = localStorage.getItem('microcatalog_token');
      if (token) headers.authorization = 'Bearer ' + token;
      const r = await fetch('/api/v1' + path, { method, headers, body: JSON.stringify(body) });
      return {
        status: r.status,
        data: (await r.json()).data,
        cache: r.headers.get('cache-control'),
      };
    },
    { path, method, body },
  );
}

async function imageReady(page, selector) {
  await page.locator(selector).first().scrollIntoViewIfNeeded();
  await page.waitForFunction((sel) => document.querySelector(sel)?.naturalWidth > 0, selector);
}

async function fits(page) {
  check(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    'Horizontal overflow',
  );
}

async function snap(page, name) {
  if (process.env.MC_LOCAL_PROOF !== 'yes') return;
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: join(runtime.work, name + '.png'),
    fullPage: true,
    maskColor: '#dce2e9',
    mask: [page.locator('#tracking-code, td[dir=ltr], .font-mono')],
  });
}

async function setupSeller(index, title, amount, color) {
  const tag = index === 1 ? 'a' : 'b';
  step('seller ' + tag + ' member login and onboarding');
  const slug = 'demo-shop-' + tag;
  const phone = '+98900000' + String(1000 + index);
  const contact = '+98900000' + String(2000 + index);
  const account = await seedMerchant(db, {
    phone,
    slug: 'invited-' + tag,
    displayName: 'عضو آزمایشی',
  });
  let otp;
  await issueMemberCode(db, phone, async (recipient, code) => {
    check(recipient === phone, 'Wrong recipient');
    otp = code;
  });
  privateValues.push(phone.slice(-10), contact.slice(-10), otp);
  const page = await newPage();
  await go(page, '/admin/login');
  await page.locator('#member-phone').fill(digits('0' + phone.slice(3)));
  let unexpectedAuth = 0;
  const countSubmission = (req) => {
    if (req.url().includes('/auth/otp/')) unexpectedAuth++;
  };
  page.on('request', countSubmission);
  await button(page, 'کد ورود دارم').click();
  await button(page, 'تغییر شماره موبایل').click();
  await page.locator('#member-phone').waitFor();
  await button(page, 'کد ورود دارم').click();
  await page.locator('#member-otp').waitFor();
  page.off('request', countSubmission);
  check(unexpectedAuth === 0, 'Switching sign-in steps submitted credentials');
  await page.locator('#member-otp').fill(digits(otp));
  await button(page, 'تأیید و ادامه').click();
  await page.waitForURL(origin + '/admin/onboarding');
  const inputs = page.locator('form input[type=text]');
  await inputs.first().fill(index === 1 ? 'سفال آبی' : 'سفال سبز');
  await inputs.nth(1).fill(slug);
  await submit(page);
  await page.waitForURL(origin + '/admin');
  await page
    .locator('a[href="/stores/' + slug + '"]')
    .first()
    .waitFor();
  const session = await page.evaluate(() => localStorage.getItem('microcatalog_token'));
  if (process.env.MC_SECURE_COOKIES === 'yes') {
    const credentials = await page.context().cookies(origin);
    const cookie = credentials.find((item) => item.name === '__Host-dl_session');
    check(
      !session && cookie?.httpOnly && cookie.secure && cookie.sameSite === 'Strict',
      'Unprotected browser credential',
    );
    check(
      !(await page.evaluate(() => document.cookie.includes('__Host-dl_session'))),
      'Session visible to client scripts',
    );
    const active = await api(page, '/auth/session');
    check(active.status === 200 && !('token' in active.data), 'Credential leaked in JSON');
    privateValues.push(cookie.value);
  } else {
    check(session?.length > 32, 'No authenticated session');
    privateValues.push(session);
  }

  step('seller ' + tag + ' category and product creation');
  await go(page, '/admin/categories/new');
  await page.locator('input[name=name]').fill('ظروف');
  await page.locator('input[name=slug]').fill('ceramics');
  await submit(page);
  await page.waitForURL(origin + '/admin/categories');
  await text(page, 'ظروف');
  step('seller ' + tag + ' category selection and product creation');
  await go(page, '/admin/products/new');
  await page.locator('input[name=title]').fill(title);
  await page.locator('input[name=slug]').fill('cup');
  await page.locator('select[name=categoryId]').selectOption({ label: 'ظروف' });
  await page.locator('input[name=priceAmount]').fill(String(amount));
  await submit(page);
  await page.waitForURL(/\/admin\/products\/[a-f0-9-]{36}$/);
  const id = new URL(page.url()).pathname.split('/').pop();

  step('seller ' + tag + ' photo upload and publication');
  const photo = await sharp({ create: { width: 300, height: 300, channels: 3, background: color } })
    .png()
    .toBuffer();
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'sample.png', mimeType: 'image/png', buffer: photo });
  await imageReady(page, 'img[alt="تصویر 1"]');
  await go(page, '/admin/products');
  await button(page, 'انتشار').click();
  await text(page, 'منتشر شده');
  return {
    page,
    id,
    phone,
    title,
    amount,
    slug,
    contact,
    merchantId: account.merchantId,
    userId: account.userId,
    productPath: '/stores/' + slug + '/products/cup',
    orderPath: '/public/stores/' + slug + '/orders',
  };
}

async function editProduct(shop, field, value) {
  await go(shop.page, '/admin/products/' + shop.id);
  const input = shop.page.locator('[name=' + field + ']');
  if (field === 'priceAmount') await input.fill(String(value));
  else await input.selectOption(value);
  await submit(shop.page);
  await shop.page.waitForURL(origin + '/admin/products');
}

async function browse(shop, other, width) {
  step('anonymous storefront, scoped product, local image at width ' + width);
  const page = await newPage(width);
  await go(page, '/stores/' + shop.slug);
  const card = page.locator('a[href="' + shop.productPath + '"]');
  await card.waitFor();
  check(!(await page.content()).includes(shop.phone.slice(-10)), 'Login phone in storefront');
  check(!(await page.content()).includes(other.title), 'Cross-store catalog');
  await imageReady(page, 'a[href="' + shop.productPath + '"] img');
  await fits(page);
  await card.click();
  await page.waitForURL(origin + shop.productPath);
  await page.locator('#order-phone').waitFor();
  await imageReady(page, 'main img');
  await page.getByText(price(shop.amount), { exact: false }).first().waitFor();
  const html = await page.content();
  check(
    !html.includes(shop.phone.slice(-10)) && !html.includes(other.title),
    'Private or cross-store product data',
  );
  check(await page.evaluate(() => !localStorage.getItem('microcatalog_token')), 'Buyer signed in');
  await fits(page);
  await snap(page, width + '-product');
  return page;
}

async function fillOrder(page, shop) {
  await page.locator('#order-phone').fill(digits('0' + shop.contact.slice(3)));
  await page.locator('#order-quantity').fill('۲');
}

async function order(page, shop, loseResponse) {
  await fillOrder(page, shop);
  let committed;
  if (loseResponse) {
    step('server commits, browser loses response, safe retry');
    runtime.loseNextReceipt(shop.orderPath);
  }
  await button(page, 'ثبت درخواست سفارش').click();
  if (loseResponse) {
    await button(page, 'تلاش دوباره با همان درخواست').waitFor();
    await page.locator('form [role=alert]').waitFor();
    const orders = await pool.query(
      'select tracking_code from order_requests where merchant_id=$1',
      [shop.merchantId],
    );
    committed = orders.rows[0]?.tracking_code;
    check(orders.rowCount === 1 && committed, 'Unexpected number of committed orders');
    check(!(await page.getByText('درخواست شما ثبت شد').count()), 'Unverified success');
    check(
      await page.evaluate(
        (value) => !JSON.stringify(sessionStorage).includes(value),
        shop.contact.slice(-10),
      ),
      'Contact persisted in browser',
    );
    await button(page, 'تلاش دوباره با همان درخواست').click();
  }
  step('checking receipt from the order endpoint');
  await text(page, 'درخواست شما ثبت شد');
  const link = page.locator('main').getByRole('link', { name: 'پیگیری درخواست' });
  const href = await link.getAttribute('href');
  check(/^\/track#[0-9a-f]{32}$/.test(href), 'Invalid receipt link');
  const trackingCode = href.split('#')[1];
  privateValues.push(trackingCode);
  check(!loseResponse || trackingCode === committed, 'Retry returned a different receipt');
  await fits(page);
  step('tracking link and nonidentifying pending status');
  await link.click();
  await text(page, 'در انتظار بررسی فروشنده');
  const result = await api(page, '/public/orders/track', 'POST', { trackingCode });
  check(
    result.status === 200 &&
      result.cache.includes('no-store') &&
      JSON.stringify(result.data) === '{"status":"pending"}',
    'Unexpected tracking payload',
  );
  check(!(await page.content()).includes(shop.contact.slice(-10)), 'Tracking leaked contact');
  return trackingCode;
}

async function decide(shop, other, action, label) {
  await shop.page.setViewportSize({ width: 360, height: 850 });
  await go(shop.page, '/admin/orders');
  await text(shop.page, shop.title);
  await fits(shop.page);
  check(
    (await shop.page.locator('a[href^="tel:"]').getAttribute('href')) === 'tel:' + shop.contact,
    'Incorrect buyer contact link',
  );
  await snap(shop.page, shop.slug + '-orders-mobile');
  const body = await shop.page.locator('body').innerText();
  check(
    body.includes(shop.contact) && !body.includes(other.contact) && !body.includes(other.title),
    'Panel scope',
  );
  await button(shop.page, action).click();
  await text(shop.page, label);
  await snap(shop.page, shop.slug + '-orders');
  const download = shop.page.waitForEvent('download');
  await button(shop.page, 'دریافت CSV').click();
  const file = await download;
  const csv = await readFile(await file.path(), 'utf8');
  check(
    csv.startsWith('\uFEFF') &&
      csv.includes("'" + shop.contact) &&
      !csv.includes(other.contact) &&
      csv.includes(shop.title) &&
      !csv.includes(other.title) &&
      csv.includes(String(shop.amount)) &&
      csv.includes(action === 'تأیید' ? 'confirmed' : 'rejected') &&
      csv.trimEnd().split('\r\n').length === 2,
    'Unsafe or incorrectly scoped CSV',
  );
  await file.delete();
  for (const [label, ext] of [
    ['دریافت PDF', 'pdf'],
    ['دریافت اکسل', 'xlsx'],
  ]) {
    const pending = shop.page.waitForEvent('download');
    await button(shop.page, label).click();
    const report = await pending;
    check(report.suggestedFilename().endsWith('.' + ext), 'Incorrect file extension');
    const data = await readFile(await report.path());
    if (ext === 'pdf') {
      check(
        data.subarray(0, 5).toString() === '%PDF-' && data.includes('/FontFile2'),
        'Missing embedded PDF font',
      );
    } else {
      const sheet = strFromU8(unzipSync(data)['xl/worksheets/sheet1.xml']);
      check(
        sheet.includes(shop.contact.replace('+98', '0')) &&
          !sheet.includes(other.contact.replace('+98', '0')) &&
          sheet.includes(shop.title) &&
          !sheet.includes(other.title) &&
          sheet.includes(String(shop.amount)) &&
          sheet.includes(action === 'تأیید' ? 'تأیید شده' : 'رد شده') &&
          sheet.includes('autoFilter ref="A3:J4"'),
        'Unsafe or incorrectly scoped spreadsheet',
      );
    }
    await report.delete();
  }
  await shop.page.setViewportSize({ width: 1440, height: 960 });
  await fits(shop.page);
}

async function run() {
  step('disposable empty database and local HTTPS');
  const { rows } = await pool.query('select count(*)::int as n from users');
  check(rows[0].n === 0, 'Use a fresh disposable database');
  runtime = await pilotRuntime();
  check((await runtime.status('/api/v1/health/ready')) === 200, 'Not ready');
  browser = await chromium.launch({
    headless: true,
    args: ['--ignore-certificate-errors-spki-list=' + runtime.pin],
  });
  console.log('Chromium', browser.version());
  const a = await setupSeller(1, 'فنجان آبی', 145000, '#4485bb');
  const b = await setupSeller(2, 'فنجان سبز', 165000, '#458675');
  const buyerA = await browse(a, b, 390);
  const buyerB = await browse(b, a, 320);

  step('server price change after viewing, explicit buyer review');
  const newPrice = 158000;
  await editProduct(a, 'priceAmount', newPrice);
  await fillOrder(buyerA, a);
  await button(buyerA, 'ثبت درخواست سفارش').click();
  await button(buyerA, 'مشاهدهٔ قیمت جدید').waitFor();
  check(
    (await pool.query('select count(*)::int as n from order_requests')).rows[0].n === 0,
    'Order created at stale price',
  );
  await Promise.all([buyerA.waitForEvent('load'), button(buyerA, 'مشاهدهٔ قیمت جدید').click()]);
  await buyerA.getByText(price(newPrice), { exact: false }).first().waitFor();
  a.amount = newPrice;
  const codeA = await order(buyerA, a, true);
  step('second merchant mobile order and isolation');
  const codeB = await order(buyerB, b, false);
  check(codeA !== codeB, 'Reused receipt');
  const orders = await pool.query(
    'select id, merchant_id, quantity, price_amount, price_currency from order_requests',
  );
  check(
    orders.rowCount === 2 &&
      orders.rows.every(
        (row) =>
          row.quantity === 2 &&
          row.price_currency === 'IRR' &&
          Number(row.price_amount) === (row.merchant_id === a.merchantId ? a.amount : b.amount),
      ),
    'Duplicate or incorrect snapshot',
  );
  const orderA = orders.rows.find((row) => row.merchant_id === a.merchantId);
  check(
    (await api(b.page, '/admin/orders/' + orderA.id, 'PATCH', { status: 'rejected' })).status ===
      404,
    'Cross-shop status update',
  );
  check((await api(buyerB, '/admin/orders')).status === 401, 'Guest read admin orders');
  step('seller decisions, scoped PDF/Excel/CSV and anonymous tracking');
  await decide(a, b, 'تأیید', 'تأیید شده');
  await decide(b, a, 'رد', 'رد شده');
  for (const [page, label] of [
    [buyerA, 'تأیید شده'],
    [buyerB, 'رد شده'],
  ]) {
    await button(page, 'پیگیری').click();
    await text(page, label);
    await fits(page);
  }
  await snap(buyerA, 'mobile-tracking');
  step('out of stock, stable URL, order refused');
  await editProduct(a, 'availabilityStatus', 'out_of_stock');
  await go(buyerA, a.productPath);
  await text(buyerA, 'این کالا فعلاً ناموجود است');
  check((await buyerA.locator('#order-phone').count()) === 0, 'Out of stock still orderable');
  check(
    (
      await api(buyerA, a.orderPath, 'POST', {
        productId: a.id,
        quantity: 1,
        contactPhone: a.contact,
        expectedPriceAmount: a.amount,
        expectedPriceCurrency: 'IRR',
        idempotencyKey: randomUUID(),
      })
    ).status === 409,
    'Unavailable item accepted',
  );
  await snap(buyerA, 'unavailable');
  if (process.env.MC_SECURE_COOKIES === 'yes') {
    step('restart isolated services and verify persisted sessions, media and decisions');
    await runtime.stopChildren();
    await runtime.boot(undefined, a.userId);
    check(
      (await api(a.page, '/admin/orders')).data.items[0].status === 'confirmed',
      'Lost order after restart',
    );
    check(
      (await api(buyerB, '/public/orders/track', 'POST', { trackingCode: codeB })).data.status ===
        'rejected',
      'Lost receipt after restart',
    );
    await go(buyerA, a.productPath);
    await imageReady(buyerA, 'main img');
    step('support message, operator-only reply and private follow-up');
    const question = 'چطور وضعیت یک درخواست را پیگیری کنم؟';
    const reply = 'صفحه پیگیری سفارش را باز کنید و کد درخواست را وارد کنید.';
    const guest = await newPage(360);
    await go(guest, '/contact');
    await guest.locator('textarea').fill(question);
    await button(guest, 'ارسال پیام').click();
    await text(guest, 'پیام شما ثبت شد');
    const receipt = await guest.locator('main code').innerText();
    check(
      /^[a-f0-9]{32}$/.test(receipt) && !guest.url().includes(receipt),
      'Invalid support receipt',
    );
    privateValues.push(receipt, question, reply);
    await fits(guest);
    check((await api(b.page, '/admin/support')).status === 403, 'Other merchant accessed inbox');
    await go(a.page, '/admin/support');
    await text(a.page, question);
    await a.page.locator('textarea').fill(reply);
    const answered = a.page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' && response.url().includes('/admin/support/'),
    );
    await button(a.page, 'ثبت پاسخ نهایی').click();
    check((await answered).ok(), 'Reply was not saved');
    await go(guest, '/support#follow-up');
    await guest.locator('main input').fill(receipt);
    await button(guest, 'دیدن پاسخ').click();
    await text(guest, reply);
    await fits(guest);
    check(!guest.url().includes(receipt), 'Support code in URL');
  }
  step('server-side logout, no external browser traffic or sensitive logs');
  await button(a.page, 'خروج').click();
  await a.page.waitForURL(origin + '/admin/login');
  if (process.env.MC_SECURE_COOKIES === 'yes') {
    check(
      !(await a.page.context().cookies(origin)).some((item) => item.name === '__Host-dl_session'),
      'Logout cookie still active',
    );
  }
  check(
    (
      await pool.query(
        'select count(*)::int as n from sessions where merchant_id=$1 and revoked_at is null',
        [a.merchantId],
      )
    ).rows[0].n === 0,
    'Session not revoked',
  );
  check(external === 0 && !pageErrors.length, 'External browser traffic or page errors');
  check(!runtime.logsContain(privateValues), 'Sensitive log entry');
  console.log('PASS two-store mobile acceptance, two orders, no external requests, no page errors');
}

try {
  await run();
} catch (error) {
  // Playwright errors can include filled fields and full URLs. Print only our fixed labels.
  console.error(
    'FAIL',
    stage,
    error.stack?.match(/journey\.mjs:\d+:\d+/)?.[0],
    error.name,
    error.constructor === Error &&
      !error.stack?.includes('playwright') &&
      /^[A-Za-z ,_-]{1,80}$/.test(error.message)
      ? error.message
      : '',
    { external, pageErrors, httpFailures },
  );
  process.exitCode = 1;
} finally {
  await browser?.close();
  await runtime?.close();
  await pool.end();
}
