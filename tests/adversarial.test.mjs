import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

import { createStore } from '../src/lib/serverStore.js';
import { createSessionToken, verifySessionToken } from '../src/lib/auth.js';
import { validateOrderPayload } from '../src/lib/formatters.js';
import { verifyRazorpayWebhookSignature } from '../src/lib/razorpay.js';

const PROJECT_ROOT = path.resolve(import.meta.dirname, '..');

test('Adversarial: duplicate productId across sizes cannot oversell stock', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'suvarna-dup-'));
  const store = createStore(path.join(tmpDir, 'suvarna.db'));
  const prod = await store.createProduct({
    name: 'Limited Polki Bracelet',
    category: 'Bangles & Kadas',
    weightGrams: 32,
    price: 210000,
    stock: 3,
    sizes: ['2.4', '2.6'],
    images: ['/images/jadau-kangan.jpg'],
  });

  await assert.rejects(
    () =>
      store.createOrder({
        customerName: 'Riya Sen',
        phone: '9876543210',
        address: '10 Park Street, Kolkata 700016',
        items: [
          { productId: prod.id, size: '2.4', quantity: 2 },
          { productId: prod.id, size: '2.6', quantity: 2 },
        ],
      }),
    (err) => err.status === 409
  );

  const after = await store.getState();
  assert.equal(after.products.find((p) => p.id === prod.id).stock, 3);
  store.close?.();
  await fs.rm(tmpDir, { recursive: true, force: true });
});

test('Adversarial: 15 concurrent orders racing for stock=2 never oversell or go negative', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'suvarna-race-'));
  const store = createStore(path.join(tmpDir, 'suvarna.db'));
  const prod = await store.createProduct({
    name: 'Race Condition Choker',
    category: 'Bridal Necklaces',
    weightGrams: 40,
    price: 300000,
    stock: 2,
    images: ['/images/guluband-choker.jpg'],
  });

  const attempts = Array.from({ length: 15 }, (_, idx) =>
    store.createOrder({
      customerName: `Buyer ${idx}`,
      phone: `98000000${String(idx).padStart(2, '0')}`,
      address: `${idx + 1} Residency Road, Bengaluru 560025`,
      items: [{ productId: prod.id, quantity: 1 }],
    })
  );

  const settled = await Promise.allSettled(attempts);
  const fulfilled = settled.filter((r) => r.status === 'fulfilled');
  const rejected = settled.filter((r) => r.status === 'rejected');

  assert.equal(fulfilled.length, 2, `expected exactly 2 successes, got ${fulfilled.length}`);
  assert.equal(rejected.length, 13);
  for (const r of rejected) {
    assert.equal(r.reason.status, 409);
  }

  const after = await store.getState();
  const updated = after.products.find((p) => p.id === prod.id);
  assert.equal(updated.stock, 0);
  assert.equal(updated.status, 'Out of Stock');

  store.close?.();
  await fs.rm(tmpDir, { recursive: true, force: true });
});

test('Adversarial: invalid quantities (0, negative, fractional, NaN, oversized) are rejected', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'suvarna-qty-'));
  const store = createStore(path.join(tmpDir, 'suvarna.db'));
  const state = await store.getState();
  const sample = state.products[0];

  for (const badQty of [0, -2, 1.5, NaN, 'two', 999]) {
    const check = validateOrderPayload({
      customerName: 'Aarav Rao',
      phone: '9829012345',
      address: '22 MG Road, Pune 411001',
      items: [{ productId: sample.id, quantity: badQty }],
    });
    assert.equal(check.valid, false, `expected quantity=${String(badQty)} to fail validation`);

    await assert.rejects(
      () =>
        store.createOrder({
          customerName: 'Aarav Rao',
          phone: '9829012345',
          address: '22 MG Road, Pune 411001',
          items: [{ productId: sample.id, quantity: badQty }],
        }),
      (err) => err.status === 400
    );
  }

  store.close?.();
  await fs.rm(tmpDir, { recursive: true, force: true });
});

test('Adversarial: changing admin password invalidates prior session tokens', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'suvarna-sess-'));
  const store = createStore(path.join(tmpDir, 'suvarna.db'));
  const admin = await store.verifyAdminCredentials('admin@suvarna-jewels.in', 'Suvarna@1958');
  assert.ok(admin);

  const secret = 'test-secret-with-32-chars-minimum!';
  const tokenBefore = createSessionToken(
    {
      adminId: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
      tokenVersion: admin.tokenVersion ?? 1,
    },
    secret
  );

  await store.updateAdminPassword(admin.id, 'NewStrong#2026');
  const refreshed = await store.getAdminById(admin.id);
  const decoded = verifySessionToken(tokenBefore, secret);
  assert.ok(decoded);
  assert.equal(admin.tokenVersion, 1);
  assert.equal(refreshed.tokenVersion, 2);
  assert.notEqual(
    decoded.tokenVersion,
    refreshed.tokenVersion,
    'tokenVersion must increment on password change so old tokens are rejected'
  );

  store.close?.();
  await fs.rm(tmpDir, { recursive: true, force: true });
});

test('Adversarial HTTP suite: auth barriers, path traversal, null JSON, spoofing, and login rate limit', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'suvarna-http-'));
  const dbPath = path.join(tmpDir, 'suvarna.db');
  const port = 3199;
  const baseUrl = `http://127.0.0.1:${port}`;

  const nextBin = path.join(PROJECT_ROOT, 'node_modules', 'next', 'dist', 'bin', 'next');
  const server = spawn(process.execPath, [nextBin, 'start', '-p', String(port), '-H', '127.0.0.1'], {
    cwd: PROJECT_ROOT,
    env: {
      ...process.env,
      SUVARNA_DB_PATH: dbPath,
      ADMIN_PASSWORD: 'Suvarna@1958',
      ADMIN_SESSION_SECRET: 'adversarial-http-secret-32-chars-min',
      NEXT_PUBLIC_SITE_URL: baseUrl,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverStderr = '';
  server.stderr.on('data', (chunk) => {
    serverStderr += chunk.toString();
  });

  try {
    // Wait until server is ready
    let ready = false;
    for (let i = 0; i < 40; i += 1) {
      try {
        const res = await fetch(`${baseUrl}/api/rates`);
        if (res.ok) {
          ready = true;
          break;
        }
      } catch {
        // retry
      }
      await new Promise((r) => setTimeout(r, 200));
    }
    assert.equal(ready, true, `Next.js test server failed to start: ${serverStderr}`);

    // 1. Unauthenticated protected endpoints must return 401
    const protectedCalls = [
      ['GET', '/api/orders'],
      ['PATCH', '/api/orders/SUV-2401', { status: 'Delivered' }],
      ['POST', '/api/products', { name: 'Hack' }],
      ['PATCH', '/api/products/suv-kundan-haar', { price: 1 }],
      ['DELETE', '/api/products/suv-kundan-haar'],
      ['PATCH', '/api/rates', { gold24k: 1, gold22k: 1, gold18k: 1, makingPct: 1 }],
      ['GET', '/api/consultations'],
      ['PATCH', '/api/consultations/CON-101', { status: 'Scheduled' }],
      ['GET', '/api/subscribers'],
      ['GET', '/api/store?scope=admin'],
      ['POST', '/api/auth/password', { currentPassword: 'x', newPassword: 'yyyyyyyy' }],
      ['POST', '/api/admin/test-alert'],
    ];

    for (const [method, endpoint, body] of protectedCalls) {
      const res = await fetch(`${baseUrl}${endpoint}`, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      assert.equal(res.status, 401, `${method} ${endpoint} should return 401, got ${res.status}`);
    }

    // 2. Path traversal and disallowed extensions on /api/media
    for (const badMedia of ['/api/media/..%2F.env', '/api/media/evil.svg', '/api/media/%2e%2e%2fpackage.json']) {
      const res = await fetch(`${baseUrl}${badMedia}`);
      assert.ok(res.status === 400 || res.status === 404, `${badMedia} returned unexpected ${res.status}`);
    }

    // 3. null JSON body must never crash with HTTP 500
    for (const [method, endpoint] of [
      ['POST', '/api/subscribers'],
      ['POST', '/api/orders'],
      ['POST', '/api/consultations'],
      ['POST', '/api/orders/lookup'],
      ['POST', '/api/auth/login'],
    ]) {
      const res = await fetch(`${baseUrl}${endpoint}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: 'null',
      });
      assert.ok(res.status >= 400 && res.status < 500, `${method} ${endpoint} with null returned ${res.status}`);
    }

    // 4. Order spoofing test: POST /api/orders cannot assert paymentStatus: 'Paid'
    const publicStoreRes = await fetch(`${baseUrl}/api/store`);
    const publicStore = await publicStoreRes.json();
    const targetProduct = publicStore.products[0];

    const spoofRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Spoof Tester',
        phone: '9876500001',
        address: '42 Heritage Lane, Jaipur 302001',
        paymentStatus: 'Paid',
        razorpayOrderId: 'order_fake_123',
        items: [{ productId: targetProduct.id, quantity: 1 }],
      }),
    });
    assert.equal(spoofRes.status, 201);
    const spoofBody = await spoofRes.json();
    assert.equal(spoofBody.order.paymentStatus, 'Pending Verification');
    assert.equal(spoofBody.order.razorpayOrderId, '');

    // 5. JSON type-confusion fuzzing must return 400 (never 500)
    const fuzzCalls = [
      ['POST', '/api/orders', { customerName: 123, phone: { n: 1 }, address: [], items: [{ productId: targetProduct.id, quantity: 1 }] }],
      ['POST', '/api/consultations', { name: 99, email: ['bad@example.com'], message: {} }],
      ['POST', '/api/subscribers', { email: ['array@example.com'] }],
    ];
    for (const [method, endpoint, body] of fuzzCalls) {
      const res = await fetch(`${baseUrl}${endpoint}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      assert.equal(res.status, 400, `${method} ${endpoint} type-fuzz expected 400, got ${res.status}`);
    }

    // 6. Authenticated Admin CRUD, Upload magic-byte check, all remaining APIs, and session revocation
    const unauthSessRes = await fetch(`${baseUrl}/api/auth/session`);
    assert.equal(unauthSessRes.status, 200);
    assert.equal((await unauthSessRes.json()).authenticated, false);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@suvarna-jewels.in', password: 'Suvarna@1958' }),
    });
    assert.equal(loginRes.status, 200);
    const cookieHeader = loginRes.headers.get('set-cookie')?.split(';')[0] || '';
    assert.ok(cookieHeader.includes('suvarna_admin_session='));

    const authSessRes = await fetch(`${baseUrl}/api/auth/session`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(authSessRes.status, 200);
    assert.equal((await authSessRes.json()).authenticated, true);

    const adminStoreRes = await fetch(`${baseUrl}/api/store?scope=admin`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(adminStoreRes.status, 200);
    assert.ok(Array.isArray((await adminStoreRes.json()).orders));

    const publicProdList = await fetch(`${baseUrl}/api/products`);
    assert.equal(publicProdList.status, 200);
    const unpagedProds = await publicProdList.json();
    assert.equal(unpagedProds.pagination, undefined);

    const pagedProdRes = await fetch(`${baseUrl}/api/products?page=2&limit=3`);
    assert.equal(pagedProdRes.status, 200);
    const pagedProds = await pagedProdRes.json();
    assert.equal(pagedProds.products.length, 3);
    assert.equal(pagedProds.pagination.page, 2);
    assert.equal(pagedProds.pagination.hasPrev, true);
    assert.ok(pagedProds.pagination.total >= 8);

    const pagedOrdersRes = await fetch(`${baseUrl}/api/orders?page=1&limit=2`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(pagedOrdersRes.status, 200);
    const pagedOrders = await pagedOrdersRes.json();
    assert.equal(pagedOrders.orders.length, 2);
    assert.equal(pagedOrders.pagination.limit, 2);

    // Payments config & unconfigured/invalid signature checks
    const payCfgRes = await fetch(`${baseUrl}/api/payments/config`);
    assert.equal(payCfgRes.status, 200);
    assert.equal((await payCfgRes.json()).enabled, false);

    const rzpOrderUnconfigured = await fetch(`${baseUrl}/api/payments/razorpay/order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(rzpOrderUnconfigured.status, 503);

    const rzpVerifyBad = await fetch(`${baseUrl}/api/payments/razorpay/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ razorpay_order_id: 'o', razorpay_payment_id: 'p', razorpay_signature: 'bad' }),
    });
    assert.equal(rzpVerifyBad.status, 400);

    const rzpWebhookUnconfigured = await fetch(`${baseUrl}/api/payments/razorpay/webhook`, {
      method: 'POST',
      body: '{}',
    });
    assert.equal(rzpWebhookUnconfigured.status, 503);

    // Spoofed upload claiming image/png with HTML payload must be rejected (400)
    const fakeForm = new FormData();
    fakeForm.append('files', new Blob(['<script>alert(1)</script>'], { type: 'image/png' }), 'evil.png');
    const badUploadRes = await fetch(`${baseUrl}/api/upload`, {
      method: 'POST',
      headers: { Cookie: cookieHeader },
      body: fakeForm,
    });
    assert.equal(badUploadRes.status, 400, `spoofed image upload expected 400, got ${badUploadRes.status}`);

    // Valid PNG magic-byte upload succeeds (201) and serves cleanly via /api/media/[filename] (200)
    const validPngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]);
    const realForm = new FormData();
    realForm.append('files', new Blob([validPngBytes], { type: 'image/png' }), 'test-piece.png');
    const goodUploadRes = await fetch(`${baseUrl}/api/upload`, {
      method: 'POST',
      headers: { Cookie: cookieHeader },
      body: realForm,
    });
    assert.equal(goodUploadRes.status, 201);
    const { urls: uploadedUrls } = await goodUploadRes.json();
    assert.equal(uploadedUrls.length, 1);
    const mediaRes = await fetch(`${baseUrl}${uploadedUrls[0]}`);
    assert.equal(mediaRes.status, 200);
    assert.equal(mediaRes.headers.get('content-type'), 'image/png');
    const uploadedFilename = path.basename(uploadedUrls[0]);
    await fs.rm(path.join(PROJECT_ROOT, 'data', 'uploads', uploadedFilename), { force: true });

    // Admin product CRUD lifecycle (create -> patch -> delete)
    const createProdRes = await fetch(`${baseUrl}/api/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({
        name: 'Adversarial Test Kanthi',
        category: 'Bridal Necklaces',
        weightGrams: 48,
        price: 425000,
        stock: 3,
        images: ['/images/kundan-haar.jpg'],
      }),
    });
    assert.equal(createProdRes.status, 201);
    const { product: createdProd } = await createProdRes.json();

    // Dedicated product page & sitemap checks
    const pdpRes = await fetch(`${baseUrl}/products/${createdProd.id}`);
    assert.equal(pdpRes.status, 200);
    const pdpHtml = await pdpRes.text();
    assert.ok(pdpHtml.includes('application/ld+json'));
    assert.ok(pdpHtml.includes('Adversarial Test Kanthi'));

    const missingPdpRes = await fetch(`${baseUrl}/products/non-existent-piece-xyz`);
    assert.equal(missingPdpRes.status, 404);

    const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`);
    assert.equal(sitemapRes.status, 200);
    const sitemapXml = await sitemapRes.text();
    assert.ok(sitemapXml.includes(`/products/${createdProd.id}`));

    // CSV export with formula injection neutralization + SQLite backup download
    const formulaOrderRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: '=CMD("calc")',
        phone: '9876500099',
        address: '99 Formula Lane, Jaipur 302001',
        items: [{ productId: createdProd.id, quantity: 1 }],
      }),
    });
    assert.equal(formulaOrderRes.status, 201);
    const { order: formulaOrder } = await formulaOrderRes.json();

    // Order status update + customer order lookup over HTTP
    const patchOrderRes = await fetch(`${baseUrl}/api/orders/${formulaOrder.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ status: 'BIS Hallmarked' }),
    });
    assert.equal(patchOrderRes.status, 200);

    const lookupHttpRes = await fetch(`${baseUrl}/api/orders/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: formulaOrder.id, contact: '9876500099' }),
    });
    assert.equal(lookupHttpRes.status, 200);
    assert.equal((await lookupHttpRes.json()).order.status, 'BIS Hallmarked');

    // Consultations, Subscribers & Rates APIs over HTTP
    const createConsultRes = await fetch(`${baseUrl}/api/consultations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Aditi Rao',
        email: 'aditi@example.com',
        phone: '9876500088',
        message: 'Looking for custom bridal Polki set.',
      }),
    });
    assert.equal(createConsultRes.status, 201);
    const { consultation: newConsult } = await createConsultRes.json();

    const listConsultRes = await fetch(`${baseUrl}/api/consultations`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(listConsultRes.status, 200);

    const patchConsultRes = await fetch(`${baseUrl}/api/consultations/${newConsult.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ status: 'Scheduled' }),
    });
    assert.equal(patchConsultRes.status, 200);

    const subPostRes = await fetch(`${baseUrl}/api/subscribers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'vip.patron@example.com' }),
    });
    assert.equal(subPostRes.status, 201);

    const subListRes = await fetch(`${baseUrl}/api/subscribers`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(subListRes.status, 200);

    const patchRatesRes = await fetch(`${baseUrl}/api/rates`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ gold24k: 8000, gold22k: 7300, gold18k: 6000, makingPct: 14, repriceCatalog: false }),
    });
    assert.equal(patchRatesRes.status, 200);

    const unauthExport = await fetch(`${baseUrl}/api/admin/export?type=orders`);
    assert.equal(unauthExport.status, 401);
    const unauthBackup = await fetch(`${baseUrl}/api/admin/backup`);
    assert.equal(unauthBackup.status, 401);

    const exportRes = await fetch(`${baseUrl}/api/admin/export?type=orders`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(exportRes.status, 200);
    const csvText = await exportRes.text();
    assert.ok(csvText.includes(`"'=CMD(""calc"")"`), 'CSV export must neutralize formula injection');

    for (const exportType of ['inventory', 'consultations', 'subscribers']) {
      const res = await fetch(`${baseUrl}/api/admin/export?type=${exportType}`, {
        headers: { Cookie: cookieHeader },
      });
      assert.equal(res.status, 200, `export type=${exportType} failed`);
    }
    const badExportRes = await fetch(`${baseUrl}/api/admin/export?type=unknown`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(badExportRes.status, 400);

    const backupRes = await fetch(`${baseUrl}/api/admin/backup`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(backupRes.status, 200);
    const backupBuf = Buffer.from(await backupRes.arrayBuffer());
    assert.equal(backupBuf.subarray(0, 15).toString('ascii'), 'SQLite format 3');

    const patchProdRes = await fetch(`${baseUrl}/api/products/${createdProd.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ stock: 1, price: 440000 }),
    });
    assert.equal(patchProdRes.status, 200);

    const delProdRes = await fetch(`${baseUrl}/api/products/${createdProd.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookieHeader },
    });
    assert.equal(delProdRes.status, 200);

    // Logout clears session cookie
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookieHeader },
    });
    assert.equal(logoutRes.status, 200);
    assert.ok((logoutRes.headers.get('set-cookie') || '').includes('Max-Age=0'));

    // Change password using authenticated session (still valid until password rotates)
    const pwRes = await fetch(`${baseUrl}/api/auth/password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ currentPassword: 'Suvarna@1958', newPassword: 'Rotated#2026' }),
    });
    assert.equal(pwRes.status, 200);

    // Old session cookie must now be rejected (401)
    const staleRes = await fetch(`${baseUrl}/api/orders`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(staleRes.status, 401, 'old session cookie must be invalidated after password change');

    // 7. Brute-force login triggers 429 after 10 total login calls (null + valid + 8 bad = 10; 11th => 429)
    for (let i = 0; i < 8; i += 1) {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@suvarna-jewels.in', password: 'wrong-password' }),
      });
      assert.equal(res.status, 401, `attempt ${i + 1} expected 401, got ${res.status}`);
    }
    const lockedRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@suvarna-jewels.in', password: 'Rotated#2026' }),
    });
    assert.equal(lockedRes.status, 429, `11th login attempt expected 429, got ${lockedRes.status}`);
    assert.ok(Number(lockedRes.headers.get('retry-after')) > 0);
  } finally {
    server.kill('SIGTERM');
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('Adversarial: Razorpay webhook signature, idempotent fulfillment, and bullion catalog repricing', async () => {
  const webhookSecret = 'whsec_suvarna_test_secret_123';
  const rawPayload = JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: { entity: { id: 'pay_wh_001', order_id: 'order_wh_001' } },
    },
  });
  const sig = crypto.createHmac('sha256', webhookSecret).update(rawPayload).digest('hex');
  assert.equal(verifyRazorpayWebhookSignature(rawPayload, sig, webhookSecret), true);
  assert.equal(verifyRazorpayWebhookSignature(`${rawPayload} `, sig, webhookSecret), false);

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'suvarna-wh-'));
  const store = createStore(path.join(tmpDir, 'suvarna.db'));
  const state = await store.getState();
  const sample = state.products[0];
  const initialStock = sample.stock;

  const snapshot = {
    customerName: 'Nandini Joshi',
    phone: '9822334455',
    email: 'nandini@example.com',
    address: '15 Koregaon Park, Pune 411001',
    items: [{ productId: sample.id, quantity: 1 }],
  };
  const quote = await store.validateAndQuoteOrder(snapshot);
  await store.recordRazorpayIntent({
    razorpayOrderId: 'order_wh_001',
    items: quote.items,
    totals: quote.totals,
    orderSnapshot: snapshot,
  });

  const first = await store.fulfillRazorpayWebhook({
    razorpayOrderId: 'order_wh_001',
    razorpayPaymentId: 'pay_wh_001',
  });
  assert.equal(first.alreadyProcessed, false);
  assert.equal(first.order.paymentStatus, 'Paid');

  const second = await store.fulfillRazorpayWebhook({
    razorpayOrderId: 'order_wh_001',
    razorpayPaymentId: 'pay_wh_001',
  });
  assert.equal(second.alreadyProcessed, true);
  const afterStock = (await store.getState()).products.find((p) => p.id === sample.id).stock;
  assert.equal(afterStock, initialStock - 1);

  // Bullion repricing recalculates catalog prices
  await store.updateRates(
    { gold24k: 8500, gold22k: 7800, gold18k: 6400, makingPct: 15 },
    { repriceCatalog: true }
  );
  const repricedSample = (await store.getState()).products.find((p) => p.id === sample.id);
  assert.notEqual(repricedSample.price, sample.price);

  // Cancelling an order restores stock atomically; re-opening decrements again
  await store.updateOrderStatus(first.order.id, 'Cancelled');
  const restoredStock = (await store.getState()).products.find((p) => p.id === sample.id).stock;
  assert.equal(restoredStock, initialStock);

  // Repeated Cancelled update is idempotent (does not inflate stock)
  await store.updateOrderStatus(first.order.id, 'Cancelled');
  const idempotentStock = (await store.getState()).products.find((p) => p.id === sample.id).stock;
  assert.equal(idempotentStock, initialStock);

  await store.updateOrderStatus(first.order.id, 'Pending');
  const reopenedStock = (await store.getState()).products.find((p) => p.id === sample.id).stock;
  assert.equal(reopenedStock, initialStock - 1);

  store.close?.();
  await fs.rm(tmpDir, { recursive: true, force: true });
});
