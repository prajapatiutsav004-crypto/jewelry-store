import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {
  MAX_PRODUCT_IMAGES,
  formatINR,
  calculateOrderTotals,
  calculateMetalEstimate,
  normalizeProductImages,
  validateProductPayload,
  validateOrderPayload,
  validateConsultationPayload,
  validateRatesPayload,
} from '../src/lib/formatters.js';

import { STUDIO_IMAGES } from '../src/lib/catalog.js';
import { createStore } from '../src/lib/serverStore.js';
import {
  createSessionToken,
  hashPassword,
  verifyPassword,
  verifySessionToken,
} from '../src/lib/auth.js';
import { verifyRazorpaySignature } from '../src/lib/razorpay.js';
import {
  buildOrderWhatsAppUrl,
  buildProductWhatsAppUrl,
  dispatchConciergeNotification,
} from '../src/lib/notifications.js';
import { paginateArray, parsePaginationParams } from '../src/lib/pagination.js';
import { createRateLimiter } from '../src/lib/rateLimit.js';

test('formatINR formats Indian currency grouping cleanly without decimals', () => {
  assert.equal(formatINR(485000), '₹4,85,000');
  assert.equal(formatINR(12500), '₹12,500');
});

test('calculateOrderTotals applies 3% GST and complimentary insured delivery above ₹50,000', () => {
  const highValue = calculateOrderTotals([{ price: 100000, quantity: 2 }]);
  assert.equal(highValue.subtotal, 200000);
  assert.equal(highValue.gstAmount, 6000);
  assert.equal(highValue.shippingFee, 0);
  assert.equal(highValue.total, 206000);

  const lowerValue = calculateOrderTotals([{ price: 20000, quantity: 1 }]);
  assert.equal(lowerValue.subtotal, 20000);
  assert.equal(lowerValue.gstAmount, 600);
  assert.equal(lowerValue.shippingFee, 750);
  assert.equal(lowerValue.total, 21350);
});

test('validation rejects missing or invalid fields with helpful messages', () => {
  const badProduct = validateProductPayload({ name: '', price: -10, stock: -1 });
  assert.equal(badProduct.valid, false);
  assert.ok(badProduct.errors.name);
  assert.ok(badProduct.errors.price);

  const badOrder = validateOrderPayload({ customerName: '', phone: '123', address: '', items: [] });
  assert.equal(badOrder.valid, false);
  assert.ok(badOrder.errors.customerName);
  assert.ok(badOrder.errors.phone);
  assert.ok(badOrder.errors.items);

  const badConsult = validateConsultationPayload({ name: 'A', email: 'not-an-email', message: '' });
  assert.equal(badConsult.valid, false);
  assert.ok(badConsult.errors.email);
  assert.ok(badConsult.errors.message);
});

test('serverStore supports product CRUD, order placement with stock decrement, and rates update', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'suvarna-store-'));
  const storePath = path.join(tmpDir, 'store.json');
  const store = createStore(storePath);

  const initial = await store.getState();
  assert.ok(initial.products.length >= 6);
  assert.ok(initial.rates.gold22k > 0);

  const created = await store.createProduct({
    name: 'Nizam Jadau Choker',
    craft: 'Hyderabadi Jadau',
    category: 'Bridal Necklaces',
    purity: '22K BIS 916',
    weightGrams: 54.5,
    price: 395000,
    stock: 2,
    image: '/images/kundan-haar.png',
    sizes: ['16"', '18"'],
    featured: true,
    description: 'Hand-set Hyderabadi Jadau choker with Basra pearl tassels.',
  });
  assert.ok(created.id);
  assert.equal(created.status, 'Low Stock');

  const order = await store.createOrder({
    customerName: 'Ananya Sharma',
    phone: '+91 9876543210',
    email: 'ananya@example.com',
    address: '14 Pali Hill, Bandra West, Mumbai 400050',
    paymentMethod: 'UPI',
    items: [{ productId: created.id, quantity: 1, size: '16"' }],
  });
  assert.match(order.id, /^SUV-/);
  assert.equal(order.totals.subtotal, 395000);
  assert.equal(order.totals.gstAmount, 11850);

  const afterOrder = await store.getState();
  const updatedProd = afterOrder.products.find((p) => p.id === created.id);
  assert.equal(updatedProd.stock, 1);

  const updatedOrder = await store.updateOrderStatus(order.id, 'BIS Hallmarked');
  assert.equal(updatedOrder.status, 'BIS Hallmarked');

  const updatedRates = await store.updateRates({ gold24k: 8100, gold22k: 7420, gold18k: 6080, makingPct: 14 });
  assert.equal(updatedRates.gold22k, 7420);

  await store.deleteProduct(created.id);
  const afterDelete = await store.getState();
  assert.equal(afterDelete.products.some((p) => p.id === created.id), false);

  await fs.rm(tmpDir, { recursive: true, force: true });
});

test('calculateMetalEstimate and validateRatesPayload compute transparent karigar quotes', () => {
  const rates = { gold24k: 8200, gold22k: 7500, gold18k: 6150, makingPct: 12 };
  const est22 = calculateMetalEstimate(40, '22K BIS 916', rates);
  assert.equal(est22.perGram, 7500);
  assert.equal(est22.metalValue, 300000);
  assert.equal(est22.makingCharge, 36000);
  assert.equal(est22.gstAmount, 10080);
  assert.equal(est22.estimatedTotal, 346080);

  const est18 = calculateMetalEstimate(10, '18K Certified Polki', rates);
  assert.equal(est18.perGram, 6150);

  const badRates = validateRatesPayload({ gold24k: 0, gold22k: -10, gold18k: 6000, makingPct: 65 });
  assert.equal(badRates.valid, false);
  assert.ok(badRates.errors.gold24k);
  assert.ok(badRates.errors.gold22k);
  assert.ok(badRates.errors.makingPct);
});

test('serverStore rejects oversold orders atomically and handles consultations & subscribers', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'suvarna-edge-'));
  const storePath = path.join(tmpDir, 'store.json');
  const store = createStore(storePath);

  const stateBefore = await store.getState();
  const sample = stateBefore.products[0];

  await assert.rejects(
    () =>
      store.createOrder({
        customerName: 'Vikram Rathore',
        phone: '9829012345',
        address: 'MI Road, Panch Batti, Jaipur 302001',
        items: [{ productId: sample.id, quantity: sample.stock + 5 }],
      }),
    (err) => err.status === 409,
  );

  await assert.rejects(
    () =>
      store.createOrder({
        customerName: 'Vikram Rathore',
        phone: '9829012345',
        address: 'MI Road, Panch Batti, Jaipur 302001',
        items: [{ productId: 'non-existent-id', quantity: 1 }],
      }),
    (err) => err.status === 404,
  );

  const consultation = await store.createConsultation({
    name: 'Meera Kapoor',
    email: 'meera@example.com',
    phone: '+91 9811122233',
    atelier: 'Mumbai · Kala Ghoda Salon',
    occasion: 'Bridal Trousseau',
    message: 'Looking for a custom uncut Polki rani haar with emerald drops.',
  });
  assert.match(consultation.id, /^CON-/);
  assert.equal(consultation.status, 'New');

  const updatedConsult = await store.updateConsultationStatus(consultation.id, 'Scheduled');
  assert.equal(updatedConsult.status, 'Scheduled');

  await assert.rejects(
    () => store.updateConsultationStatus(consultation.id, 'InvalidStatus'),
    (err) => err.status === 400,
  );

  const sub1 = await store.addSubscriber('  Royal.Patron@Example.COM ');
  const sub2 = await store.addSubscriber('royal.patron@example.com');
  assert.equal(sub1.email, 'royal.patron@example.com');
  assert.equal(sub2.subscribedAt, sub1.subscribedAt);

  await fs.rm(tmpDir, { recursive: true, force: true });
});

test('catalog exposes at least 15 studio images and product galleries enforce 15-image maximum', async () => {
  assert.equal(MAX_PRODUCT_IMAGES, 15);
  assert.ok(STUDIO_IMAGES.length >= 15, `expected >= 15 studio images, got ${STUDIO_IMAGES.length}`);

  const fifteen = STUDIO_IMAGES.slice(0, 15).map((item) => item.path);
  assert.equal(normalizeProductImages(fifteen).length, 15);

  const tooMany = validateProductPayload({
    name: 'Test Haar',
    category: 'Bridal Necklaces',
    weightGrams: 50,
    price: 350000,
    stock: 2,
    images: [...fifteen, '/images/atelier-craft.jpg'],
  });
  assert.equal(tooMany.valid, false);
  assert.ok(tooMany.errors.images);

  const unsafePath = validateProductPayload({
    name: 'Test Haar',
    category: 'Bridal Necklaces',
    weightGrams: 50,
    price: 350000,
    stock: 2,
    images: ['javascript:alert(1)'],
  });
  assert.equal(unsafePath.valid, false);
  assert.ok(unsafePath.errors.images);

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'suvarna-gallery-'));
  const store = createStore(path.join(tmpDir, 'store.json'));

  const created = await store.createProduct({
    name: 'Nizam Jadau Gallery Set',
    category: 'Bridal Necklaces',
    weightGrams: 65,
    price: 510000,
    stock: 2,
    images: fifteen,
  });
  assert.equal(created.images.length, 15);
  assert.equal(created.image, fifteen[0]);

  const reordered = [fifteen[3], fifteen[0], fifteen[1]];
  const updated = await store.updateProduct(created.id, { images: reordered });
  assert.deepEqual(updated.images, reordered);
  assert.equal(updated.image, fifteen[3]);

  await fs.rm(tmpDir, { recursive: true, force: true });
});

test('SQLite persistence survives store re-instantiation and handles admin credentials cleanly', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'suvarna-sqlite-'));
  const dbPath = path.join(tmpDir, 'suvarna.db');

  const storeA = createStore(dbPath);
  const created = await storeA.createProduct({
    name: 'SQLite Verified Kanthi',
    category: 'Bridal Necklaces',
    weightGrams: 42,
    price: 340000,
    stock: 3,
    images: ['/images/kundan-haar.jpg'],
  });

  const validAdmin = await storeA.verifyAdminCredentials('admin@suvarna-jewels.in', 'Suvarna@1958');
  assert.ok(validAdmin);
  assert.equal(validAdmin.email, 'admin@suvarna-jewels.in');

  const invalidAdmin = await storeA.verifyAdminCredentials('admin@suvarna-jewels.in', 'wrong-pass');
  assert.equal(invalidAdmin, null);

  await storeA.updateAdminPassword(validAdmin.id, 'Suvarna@2026');
  storeA.close?.();

  const storeB = createStore(dbPath);
  const stateB = await storeB.getState();
  assert.ok(stateB.products.some((p) => p.id === created.id));
  const afterUpdateLogin = await storeB.verifyAdminCredentials('admin@suvarna-jewels.in', 'Suvarna@2026');
  assert.ok(afterUpdateLogin);
  storeB.close?.();

  await fs.rm(tmpDir, { recursive: true, force: true });
});

test('auth tokens and Razorpay HMAC signature verification enforce cryptographic integrity', async () => {
  const hash = hashPassword('StrongJewel#916');
  assert.equal(verifyPassword('StrongJewel#916', hash), true);
  assert.equal(verifyPassword('WrongPass', hash), false);

  const secret = 'test-session-secret-32-chars-minimum-len';
  const token = createSessionToken(
    { adminId: 'adm-1', email: 'admin@suvarna-jewels.in', role: 'Owner' },
    secret,
    60
  );
  const decoded = verifySessionToken(token, secret);
  assert.equal(decoded?.email, 'admin@suvarna-jewels.in');
  assert.equal(verifySessionToken(`${token}tampered`, secret), null);
  assert.equal(verifySessionToken(token, 'wrong-secret'), null);

  const rzpSecret = 'rzp_test_secret_123';
  const rzpOrderId = 'order_Suvarna123';
  const rzpPaymentId = 'pay_Suvarna456';
  const expectedSig = crypto
    .createHmac('sha256', rzpSecret)
    .update(`${rzpOrderId}|${rzpPaymentId}`)
    .digest('hex');

  assert.equal(
    verifyRazorpaySignature({
      razorpayOrderId: rzpOrderId,
      razorpayPaymentId: rzpPaymentId,
      razorpaySignature: expectedSig,
      secret: rzpSecret,
    }),
    true
  );
  assert.equal(
    verifyRazorpaySignature({
      razorpayOrderId: rzpOrderId,
      razorpayPaymentId: rzpPaymentId,
      razorpaySignature: '0'.repeat(expectedSig.length),
      secret: rzpSecret,
    }),
    false
  );

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'suvarna-rzp-'));
  const store = createStore(path.join(tmpDir, 'suvarna.db'));
  const state = await store.getState();
  const sample = state.products[0];
  const paidOrder = await store.createOrder({
    customerName: 'Devika Nair',
    phone: '+91 9845011223',
    address: '12 Lavelle Road, Bengaluru 560001',
    paymentMethod: 'Razorpay Online',
    paymentStatus: 'Paid',
    razorpayOrderId: rzpOrderId,
    razorpayPaymentId: rzpPaymentId,
    items: [{ productId: sample.id, quantity: 1 }],
  });
  assert.equal(paidOrder.paymentStatus, 'Paid');
  assert.equal(paidOrder.razorpayPaymentId, rzpPaymentId);
  store.close?.();

  await fs.rm(tmpDir, { recursive: true, force: true });
});

test('WhatsApp concierge links route to configured salon WhatsApp number 918866896964', () => {
  const prodUrl = buildProductWhatsAppUrl({
    name: 'Maharani Panna Kundan Haar',
    sku: 'SUV-001',
    purity: '22K BIS 916',
    weightGrams: 78.4,
  });
  assert.ok(prodUrl.startsWith('https://wa.me/918866896964?text='));
  assert.ok(prodUrl.includes('Maharani%20Panna%20Kundan%20Haar'));

  const orderUrl = buildOrderWhatsAppUrl({
    id: 'SUV-2404',
    status: 'Pending',
    totals: { total: 705550 },
  });
  assert.ok(orderUrl.startsWith('https://wa.me/918866896964?text='));
  assert.ok(orderUrl.includes('SUV-2404'));
});

test('dispatchConciergeNotification formats free ntfy.sh and Telegram alerts cleanly', async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url, init });
    return { ok: true, status: 200 };
  };

  const prevTopic = process.env.NTFY_TOPIC;
  const prevUrl = process.env.CONCIERGE_WEBHOOK_URL;
  const prevTgToken = process.env.TELEGRAM_BOT_TOKEN;
  const prevTgChat = process.env.TELEGRAM_CHAT_ID;

  try {
    delete process.env.CONCIERGE_WEBHOOK_URL;
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TELEGRAM_CHAT_ID;
    process.env.NTFY_TOPIC = 'suvarna-test-topic';

    const ntfyRes = await dispatchConciergeNotification(
      'order.created',
      { orderId: 'SUV-2499', customerName: 'Riya', total: 250000 },
      mockFetch
    );
    assert.equal(ntfyRes.sent, true);
    assert.equal(ntfyRes.provider, 'ntfy');
    assert.equal(calls[0].url, 'https://ntfy.sh/suvarna-test-topic');
    assert.ok(calls[0].init.headers.Title.includes('SUV-2499'));
    assert.ok(calls[0].init.body.includes('Riya'));

    process.env.TELEGRAM_BOT_TOKEN = '123:abc';
    process.env.TELEGRAM_CHAT_ID = '999888';
    const tgRes = await dispatchConciergeNotification(
      'consultation.created',
      { consultationId: 'CON-110', atelier: 'Jaipur', occasion: 'Bridal' },
      mockFetch
    );
    assert.equal(tgRes.sent, true);
    assert.equal(tgRes.provider, 'telegram');
    assert.equal(calls[1].url, 'https://api.telegram.org/bot123:abc/sendMessage');
  } finally {
    if (prevTopic === undefined) delete process.env.NTFY_TOPIC;
    else process.env.NTFY_TOPIC = prevTopic;
    if (prevUrl === undefined) delete process.env.CONCIERGE_WEBHOOK_URL;
    else process.env.CONCIERGE_WEBHOOK_URL = prevUrl;
    if (prevTgToken === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = prevTgToken;
    if (prevTgChat === undefined) delete process.env.TELEGRAM_CHAT_ID;
    else process.env.TELEGRAM_CHAT_ID = prevTgChat;
  }
});

test('paginateArray and parsePaginationParams clamp bounds and preserve backward compatibility', () => {
  const disabled = parsePaginationParams('http://localhost:3000/api/products');
  assert.equal(disabled.enabled, false);

  const parsed = parsePaginationParams('http://localhost:3000/api/products?page=2&limit=500', {
    maxLimit: 100,
  });
  assert.equal(parsed.enabled, true);
  assert.equal(parsed.page, 2);
  assert.equal(parsed.limit, 100);

  const items = Array.from({ length: 10 }, (_, idx) => idx + 1);
  const page2 = paginateArray(items, 2, 4);
  assert.deepEqual(page2.items, [5, 6, 7, 8]);
  assert.equal(page2.pagination.totalPages, 3);
  assert.equal(page2.pagination.hasPrev, true);
  assert.equal(page2.pagination.hasNext, true);
  assert.equal(page2.pagination.startIndex, 5);
  assert.equal(page2.pagination.endIndex, 8);

  const clamped = paginateArray(items, 99, 4);
  assert.equal(clamped.pagination.page, 3);
  assert.deepEqual(clamped.items, [9, 10]);

  const empty = paginateArray([], 1, 8);
  assert.equal(empty.pagination.totalPages, 1);
  assert.equal(empty.pagination.startIndex, 0);
});

test('Razorpay payment intents reject tampered quotes, prevent replay, and support order lookup', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'suvarna-intent-'));
  const store = createStore(path.join(tmpDir, 'suvarna.db'));
  const state = await store.getState();
  const cheapItem = state.products[state.products.length - 1];
  const expensiveItem = state.products[0];

  const quoteInput = {
    customerName: 'Kavya Mehta',
    phone: '+91 9820011223',
    email: 'kavya@example.com',
    address: '8 Carmichael Road, Mumbai 400026',
    items: [{ productId: cheapItem.id, quantity: 1 }],
  };
  const quote = await store.validateAndQuoteOrder(quoteInput);
  await store.recordRazorpayIntent({
    razorpayOrderId: 'order_bound_001',
    items: quote.items,
    totals: quote.totals,
  });

  // Tampering with item/total must be rejected even with a valid signature
  await assert.rejects(
    () =>
      store.completeRazorpayOrder({
        razorpayOrderId: 'order_bound_001',
        razorpayPaymentId: 'pay_bound_001',
        orderDetails: {
          ...quoteInput,
          items: [{ productId: expensiveItem.id, quantity: 1 }],
        },
      }),
    (err) => err.status === 400
  );

  // Genuine completion succeeds and decrements stock once
  const initialStock = cheapItem.stock;
  const firstResult = await store.completeRazorpayOrder({
    razorpayOrderId: 'order_bound_001',
    razorpayPaymentId: 'pay_bound_001',
    orderDetails: quoteInput,
  });
  assert.equal(firstResult.alreadyProcessed, false);
  assert.equal(firstResult.order.paymentStatus, 'Paid');

  const afterFirst = await store.getState();
  assert.equal(afterFirst.products.find((p) => p.id === cheapItem.id).stock, initialStock - 1);

  // Idempotent retry with same paymentId returns existing order without extra stock decrement
  const retryResult = await store.completeRazorpayOrder({
    razorpayOrderId: 'order_bound_001',
    razorpayPaymentId: 'pay_bound_001',
    orderDetails: quoteInput,
  });
  assert.equal(retryResult.alreadyProcessed, true);
  assert.equal(retryResult.order.id, firstResult.order.id);
  const afterRetry = await store.getState();
  assert.equal(afterRetry.products.find((p) => p.id === cheapItem.id).stock, initialStock - 1);

  // Replay with a different payment ID is rejected
  await assert.rejects(
    () =>
      store.completeRazorpayOrder({
        razorpayOrderId: 'order_bound_001',
        razorpayPaymentId: 'pay_different_002',
        orderDetails: quoteInput,
      }),
    (err) => err.status === 409
  );

  // Order lookup succeeds with matching phone or email and rejects wrong contact
  const foundByPhone = await store.lookupOrder({
    orderId: firstResult.order.id.toLowerCase(),
    contact: '9820011223',
  });
  assert.equal(foundByPhone.id, firstResult.order.id);
  assert.equal(foundByPhone.totals.total, quote.totals.total);

  const foundByEmail = await store.lookupOrder({
    orderId: firstResult.order.id,
    contact: 'KAVYA@EXAMPLE.COM',
  });
  assert.equal(foundByEmail.id, firstResult.order.id);

  await assert.rejects(
    () => store.lookupOrder({ orderId: firstResult.order.id, contact: '9999999999' }),
    (err) => err.status === 404
  );

  store.close?.();
  await fs.rm(tmpDir, { recursive: true, force: true });
});

test('createRateLimiter enforces sliding window limits and resets cleanly', () => {
  const limiter = createRateLimiter({ name: 'test-auth', maxAttempts: 2, windowMs: 60_000 });
  const t0 = 1_000_000;
  assert.equal(limiter.check('1.2.3.4', t0).allowed, true);
  assert.equal(limiter.check('1.2.3.4', t0 + 100).allowed, true);

  const blocked = limiter.check('1.2.3.4', t0 + 200);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 59);

  // Different IP is unaffected, and original IP recovers after window expires
  assert.equal(limiter.check('5.6.7.8', t0 + 200).allowed, true);
  assert.equal(limiter.check('1.2.3.4', t0 + 60_001).allowed, true);
});
