import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword, verifyPassword } from './auth.js';
import {
  CONSULTATION_STATUSES,
  INITIAL_CONSULTATIONS,
  INITIAL_GOLD_RATES,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_SUBSCRIBERS,
  ORDER_STATUSES,
} from './catalog.js';
import {
  MAX_PRODUCT_IMAGES,
  calculateMetalEstimate,
  calculateOrderTotals,
  computeStockStatus,
  normalizeProductImages,
  validateConsultationPayload,
  validateOrderPayload,
  validateProductPayload,
  validateRatesPayload,
} from './formatters.js';

function safeTrim(value, fallback = '') {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function normalizeProductRecord(raw) {
  const images = normalizeProductImages(raw?.images, raw?.image || '/images/kundan-haar.jpg').slice(
    0,
    MAX_PRODUCT_IMAGES
  );
  const safeImages = images.length > 0 ? images : ['/images/kundan-haar.jpg'];
  return {
    ...raw,
    images: safeImages,
    image: safeImages[0],
  };
}

function resolveDbPaths(customPath) {
  const defaultDbPath = process.env.SUVARNA_DB_PATH?.trim() || path.join(process.cwd(), 'data', 'suvarna.db');
  const raw = customPath || defaultDbPath;
  if (raw.endsWith('.json')) {
    return {
      dbPath: raw.replace(/\.json$/i, '.db'),
      legacyJsonPath: raw,
    };
  }
  const legacySibling = path.join(path.dirname(raw), 'store.json');
  return {
    dbPath: raw,
    legacyJsonPath: legacySibling,
  };
}

function safeParseJson(raw, fallback) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function createStore(customPath) {
  const { dbPath, legacyJsonPath } = resolveDbPaths(customPath);
  let db = null;
  let queue = Promise.resolve();

  const withLock = (fn) => {
    const next = queue.then(fn, fn);
    queue = next.catch(() => {});
    return next;
  };

  function getDb() {
    if (db) return db;

    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    db = new DatabaseSync(dbPath);
    db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 5000;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        sort_order INTEGER NOT NULL DEFAULT 0,
        sku TEXT NOT NULL,
        name TEXT NOT NULL,
        craft TEXT NOT NULL,
        category TEXT NOT NULL,
        purity TEXT NOT NULL,
        weight_grams REAL NOT NULL,
        price INTEGER NOT NULL,
        stock INTEGER NOT NULL,
        status TEXT NOT NULL,
        featured INTEGER NOT NULL DEFAULT 0,
        badge TEXT NOT NULL,
        sizes_json TEXT NOT NULL,
        images_json TEXT NOT NULL,
        gemstones TEXT NOT NULL,
        description TEXT NOT NULL,
        delivery_estimate TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        seq INTEGER NOT NULL DEFAULT 0,
        customer_name TEXT NOT NULL,
        phone TEXT NOT NULL,
        email TEXT NOT NULL DEFAULT '',
        address TEXT NOT NULL,
        payment_method TEXT NOT NULL,
        payment_status TEXT NOT NULL DEFAULT 'Pending Verification',
        razorpay_order_id TEXT NOT NULL DEFAULT '',
        razorpay_payment_id TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL,
        subtotal INTEGER NOT NULL,
        gst_amount INTEGER NOT NULL,
        shipping_fee INTEGER NOT NULL,
        total INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        product_id TEXT NOT NULL,
        name TEXT NOT NULL,
        size TEXT NOT NULL,
        purity TEXT NOT NULL,
        price INTEGER NOT NULL,
        quantity INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS consultations (
        id TEXT PRIMARY KEY,
        seq INTEGER NOT NULL DEFAULT 0,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT NOT NULL,
        atelier TEXT NOT NULL,
        preferred_date TEXT NOT NULL,
        occasion TEXT NOT NULL,
        message TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS rates (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        gold24k INTEGER NOT NULL,
        gold22k INTEGER NOT NULL,
        gold18k INTEGER NOT NULL,
        making_pct REAL NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS subscribers (
        email TEXT PRIMARY KEY,
        subscribed_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS admins (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        role TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        is_default_password INTEGER NOT NULL DEFAULT 0,
        token_version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS payment_intents (
        razorpay_order_id TEXT PRIMARY KEY,
        razorpay_payment_id TEXT UNIQUE,
        expected_total INTEGER NOT NULL,
        payload_hash TEXT NOT NULL,
        order_snapshot_json TEXT,
        status TEXT NOT NULL DEFAULT 'Created',
        order_id TEXT,
        created_at TEXT NOT NULL,
        paid_at TEXT
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_rzp_order_unique
        ON orders(razorpay_order_id) WHERE razorpay_order_id <> '';

      CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_rzp_payment_unique
        ON orders(razorpay_payment_id) WHERE razorpay_payment_id <> '';
    `);

    try {
      db.exec('ALTER TABLE admins ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1');
    } catch {
      // Column already exists on fresh or migrated DBs
    }
    try {
      db.exec('ALTER TABLE payment_intents ADD COLUMN order_snapshot_json TEXT');
    } catch {
      // Column already exists on fresh or migrated DBs
    }

    seedIfEmpty(db);
    ensureDefaultAdmin(db);
    return db;
  }

  function insertProductRow(database, product, sortOrder) {
    const normalized = normalizeProductRecord(product);
    database
      .prepare(
        `INSERT INTO products (
          id, sort_order, sku, name, craft, category, purity, weight_grams,
          price, stock, status, featured, badge, sizes_json, images_json,
          gemstones, description, delivery_estimate
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        normalized.id,
        sortOrder,
        normalized.sku,
        normalized.name,
        normalized.craft,
        normalized.category,
        normalized.purity,
        Number(normalized.weightGrams),
        Math.round(Number(normalized.price)),
        Math.max(0, Math.floor(Number(normalized.stock) || 0)),
        normalized.status || computeStockStatus(normalized.stock),
        normalized.featured ? 1 : 0,
        normalized.badge || 'BIS 916 Hallmarked',
        JSON.stringify(Array.isArray(normalized.sizes) && normalized.sizes.length ? normalized.sizes : ['Standard Fit']),
        JSON.stringify(normalized.images),
        normalized.gemstones || 'Hand-selected Precious Stones',
        normalized.description || '',
        normalized.deliveryEstimate || 'Insured Vault Dispatch in 3–5 Days'
      );
  }

  function insertOrderRow(database, order, seq) {
    database
      .prepare(
        `INSERT INTO orders (
          id, seq, customer_name, phone, email, address, payment_method,
          payment_status, razorpay_order_id, razorpay_payment_id, status,
          subtotal, gst_amount, shipping_fee, total, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        order.id,
        seq,
        order.customerName,
        order.phone,
        order.email || '',
        order.address,
        order.paymentMethod || 'UPI',
        order.paymentStatus || (order.status === 'Delivered' ? 'Paid' : 'Pending Verification'),
        order.razorpayOrderId || '',
        order.razorpayPaymentId || '',
        order.status || 'Pending',
        order.totals?.subtotal || 0,
        order.totals?.gstAmount || 0,
        order.totals?.shippingFee || 0,
        order.totals?.total || 0,
        order.createdAt || new Date().toISOString()
      );

    const insertItem = database.prepare(
      `INSERT INTO order_items (order_id, product_id, name, size, purity, price, quantity)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const item of order.items || []) {
      insertItem.run(
        order.id,
        item.productId,
        item.name,
        item.size || 'Standard Fit',
        item.purity || '22K BIS 916',
        Math.round(Number(item.price) || 0),
        Math.max(1, Math.floor(Number(item.quantity) || 1))
      );
    }
  }

  function seedIfEmpty(database) {
    const productCount = database.prepare('SELECT COUNT(*) AS cnt FROM products').get().cnt;
    if (productCount > 0) return;

    let legacy = null;
    if (legacyJsonPath && fs.existsSync(/*turbopackIgnore: true*/ legacyJsonPath)) {
      legacy = safeParseJson(fs.readFileSync(/*turbopackIgnore: true*/ legacyJsonPath, 'utf8'), null);
    }

    const seedProducts = Array.isArray(legacy?.products) && legacy.products.length > 0
      ? legacy.products
      : INITIAL_PRODUCTS;
    const seedOrders = Array.isArray(legacy?.orders) ? legacy.orders : INITIAL_ORDERS;
    const seedConsultations = Array.isArray(legacy?.consultations)
      ? legacy.consultations
      : INITIAL_CONSULTATIONS;
    const seedRates = legacy?.rates || INITIAL_GOLD_RATES;
    const seedSubscribers = Array.isArray(legacy?.subscribers)
      ? legacy.subscribers
      : INITIAL_SUBSCRIBERS;

    database.exec('BEGIN IMMEDIATE');
    try {
      seedProducts.forEach((p, idx) => insertProductRow(database, p, (seedProducts.length - idx) * 10));

      seedOrders.forEach((o, idx) => insertOrderRow(database, o, seedOrders.length - idx));

      const insertConsult = database.prepare(
        `INSERT OR IGNORE INTO consultations (
          id, seq, name, email, phone, atelier, preferred_date, occasion, message, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      seedConsultations.forEach((c, idx) => {
        insertConsult.run(
          c.id,
          seedConsultations.length - idx,
          c.name,
          c.email,
          c.phone || 'Not provided',
          c.atelier || 'Jaipur · Johari Bazaar Haveli',
          c.preferredDate || 'Flexible',
          c.occasion || 'Bespoke Inquiry',
          c.message,
          c.status || 'New',
          c.createdAt || new Date().toISOString()
        );
      });

      database
        .prepare(
          `INSERT OR REPLACE INTO rates (id, gold24k, gold22k, gold18k, making_pct, updated_at)
           VALUES (1, ?, ?, ?, ?, ?)`
        )
        .run(
          Math.round(Number(seedRates.gold24k)),
          Math.round(Number(seedRates.gold22k)),
          Math.round(Number(seedRates.gold18k)),
          Number(seedRates.makingPct),
          seedRates.updatedAt || new Date().toISOString()
        );

      const insertSub = database.prepare(
        'INSERT OR IGNORE INTO subscribers (email, subscribed_at) VALUES (?, ?)'
      );
      for (const s of seedSubscribers) {
        if (s?.email) {
          insertSub.run(String(s.email).trim().toLowerCase(), s.subscribedAt || new Date().toISOString());
        }
      }

      database.exec('COMMIT');
    } catch (err) {
      database.exec('ROLLBACK');
      throw err;
    }
  }

  function ensureDefaultAdmin(database) {
    const count = database.prepare('SELECT COUNT(*) AS cnt FROM admins').get().cnt;
    if (count > 0) return;

    const email = (process.env.ADMIN_EMAIL?.trim() || 'admin@suvarna-jewels.in').toLowerCase();
    const rawPassword = process.env.ADMIN_PASSWORD?.trim() || 'Suvarna@1958';
    const isDefault = !process.env.ADMIN_PASSWORD?.trim();

    database
      .prepare(
        `INSERT INTO admins (id, email, name, role, password_hash, is_default_password, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        'adm-primary',
        email,
        'Jaipur Master Curator',
        'Atelier Owner',
        hashPassword(rawPassword),
        isDefault ? 1 : 0,
        new Date().toISOString()
      );
  }

  function mapProductRow(row) {
    const images = normalizeProductImages(safeParseJson(row.images_json, []), '/images/kundan-haar.jpg');
    return {
      id: row.id,
      sku: row.sku,
      name: row.name,
      craft: row.craft,
      category: row.category,
      purity: row.purity,
      weightGrams: row.weight_grams,
      price: row.price,
      stock: row.stock,
      status: row.status,
      featured: Boolean(row.featured),
      badge: row.badge,
      sizes: safeParseJson(row.sizes_json, ['Standard Fit']),
      image: images[0] || '/images/kundan-haar.jpg',
      images: images.length > 0 ? images : ['/images/kundan-haar.jpg'],
      gemstones: row.gemstones,
      description: row.description,
      deliveryEstimate: row.delivery_estimate,
    };
  }

  function mapOrderRows(database, orderRows) {
    const itemsStmt = database.prepare(
      'SELECT product_id, name, size, purity, price, quantity FROM order_items WHERE order_id = ? ORDER BY id ASC'
    );
    return orderRows.map((row) => ({
      id: row.id,
      customerName: row.customer_name,
      phone: row.phone,
      email: row.email,
      address: row.address,
      paymentMethod: row.payment_method,
      paymentStatus: row.payment_status,
      razorpayOrderId: row.razorpay_order_id || undefined,
      razorpayPaymentId: row.razorpay_payment_id || undefined,
      status: row.status,
      createdAt: row.created_at,
      items: itemsStmt.all(row.id).map((it) => ({
        productId: it.product_id,
        name: it.name,
        size: it.size,
        purity: it.purity,
        price: it.price,
        quantity: it.quantity,
      })),
      totals: {
        subtotal: row.subtotal,
        gstAmount: row.gst_amount,
        shippingFee: row.shipping_fee,
        total: row.total,
      },
    }));
  }

  function readAllProducts(database) {
    const rows = database.prepare('SELECT * FROM products ORDER BY sort_order DESC, rowid ASC').all();
    return rows.map(mapProductRow);
  }

  function readRates(database) {
    const row = database.prepare('SELECT * FROM rates WHERE id = 1').get();
    if (!row) return structuredClone(INITIAL_GOLD_RATES);
    return {
      gold24k: row.gold24k,
      gold22k: row.gold22k,
      gold18k: row.gold18k,
      makingPct: row.making_pct,
      updatedAt: row.updated_at,
    };
  }

  function resolveOrderItems(database, reqItems) {
    const requestedByProduct = new Map();
    const resolvedItems = [];
    for (const reqItem of reqItems) {
      const row = database.prepare('SELECT * FROM products WHERE id = ?').get(reqItem.productId);
      if (!row) {
        const err = new Error(`Product ${reqItem.productId} not found`);
        err.status = 404;
        throw err;
      }
      const product = mapProductRow(row);
      const quantity = reqItem.quantity === undefined ? 1 : Number(reqItem.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
        const err = new Error(`Invalid quantity for ${product.name}`);
        err.status = 400;
        throw err;
      }
      const alreadyRequested = requestedByProduct.get(product.id) || 0;
      const totalRequested = alreadyRequested + quantity;
      if (product.stock < totalRequested) {
        const err = new Error(`Insufficient stock for ${product.name}`);
        err.status = 409;
        throw err;
      }
      requestedByProduct.set(product.id, totalRequested);
      resolvedItems.push({
        productId: product.id,
        name: product.name,
        size: reqItem.size || product.sizes[0] || 'Standard Fit',
        purity: product.purity,
        price: product.price,
        quantity,
        nextStock: product.stock - totalRequested,
      });
    }
    const cleanItems = resolvedItems.map(({ nextStock: _ignored, ...rest }) => rest);
    const totals = calculateOrderTotals(cleanItems);
    return { resolvedItems, cleanItems, totals };
  }

  function hashOrderQuote(cleanItems, totals) {
    const canonical = {
      total: totals.total,
      items: cleanItems.map((item) => ({
        productId: item.productId,
        size: item.size,
        quantity: item.quantity,
        price: item.price,
      })),
    };
    return crypto.createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
  }

  function commitNewOrder(database, input, resolved) {
    const updateProd = database.prepare('UPDATE products SET stock = ?, status = ? WHERE id = ?');
    for (const item of resolved.resolvedItems) {
      updateProd.run(item.nextStock, computeStockStatus(item.nextStock), item.productId);
    }

    const countRow = database.prepare('SELECT COUNT(*) AS cnt, COALESCE(MAX(seq), 0) AS maxSeq FROM orders').get();
    const orderNum = 2401 + Math.max(countRow.cnt, countRow.maxSeq);
    const order = {
      id: `SUV-${orderNum}`,
      customerName: safeTrim(input.customerName),
      phone: safeTrim(input.phone),
      email: safeTrim(input.email),
      address: safeTrim(input.address),
      paymentMethod: safeTrim(input.paymentMethod, 'UPI'),
      paymentStatus: safeTrim(input.paymentStatus, 'Pending Verification'),
      razorpayOrderId: safeTrim(input.razorpayOrderId),
      razorpayPaymentId: safeTrim(input.razorpayPaymentId),
      status: 'Pending',
      createdAt: new Date().toISOString(),
      items: resolved.cleanItems,
      totals: resolved.totals,
    };

    insertOrderRow(database, order, countRow.maxSeq + 1);
    return order;
  }

  return {
    getState() {
      return withLock(async () => {
        const database = getDb();
        const products = readAllProducts(database);
        const orderRows = database.prepare('SELECT * FROM orders ORDER BY seq DESC, created_at DESC').all();
        const orders = mapOrderRows(database, orderRows);
        const consultations = database
          .prepare('SELECT * FROM consultations ORDER BY seq DESC, created_at DESC')
          .all()
          .map((c) => ({
            id: c.id,
            name: c.name,
            email: c.email,
            phone: c.phone,
            atelier: c.atelier,
            preferredDate: c.preferred_date,
            occasion: c.occasion,
            message: c.message,
            status: c.status,
            createdAt: c.created_at,
          }));
        const rates = readRates(database);
        const subscribers = database
          .prepare('SELECT email, subscribed_at FROM subscribers ORDER BY rowid DESC')
          .all()
          .map((s) => ({ email: s.email, subscribedAt: s.subscribed_at }));

        return { products, orders, consultations, rates, subscribers };
      });
    },

    getPublicState() {
      return withLock(async () => {
        const database = getDb();
        return {
          products: readAllProducts(database),
          rates: readRates(database),
        };
      });
    },

    listProducts() {
      return withLock(async () => readAllProducts(getDb()));
    },

    listOrders() {
      return withLock(async () => {
        const database = getDb();
        const rows = database.prepare('SELECT * FROM orders ORDER BY seq DESC, created_at DESC').all();
        return mapOrderRows(database, rows);
      });
    },

    listConsultations() {
      return withLock(async () =>
        getDb()
          .prepare('SELECT * FROM consultations ORDER BY seq DESC, created_at DESC')
          .all()
          .map((c) => ({
            id: c.id,
            name: c.name,
            email: c.email,
            phone: c.phone,
            atelier: c.atelier,
            preferredDate: c.preferred_date,
            occasion: c.occasion,
            message: c.message,
            status: c.status,
            createdAt: c.created_at,
          }))
      );
    },

    listSubscribers() {
      return withLock(async () =>
        getDb()
          .prepare('SELECT email, subscribed_at FROM subscribers ORDER BY rowid DESC')
          .all()
          .map((s) => ({ email: s.email, subscribedAt: s.subscribed_at }))
      );
    },

    createProduct(input) {
      return withLock(async () => {
        const validation = validateProductPayload(input);
        if (!validation.valid) {
          const err = new Error('Invalid product details');
          err.status = 400;
          err.errors = validation.errors;
          throw err;
        }
        const database = getDb();
        const maxSort = database.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM products').get().m;
        const stock = Math.max(0, Math.floor(Number(input.stock) || 0));
        const slugBase = String(input.name)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '');
        const images = normalizeProductImages(input.images, input.image || '/images/kundan-haar.jpg');
        const safeImages = images.length > 0 ? images : ['/images/kundan-haar.jpg'];
        const product = {
          id: `suv-${slugBase || 'piece'}-${Date.now().toString().slice(-4)}`,
          sku: safeTrim(input.sku) || `SUV-${Math.floor(100 + Math.random() * 899)}`,
          name: safeTrim(input.name),
          craft: safeTrim(input.craft, 'Handcrafted Jaipur Atelier'),
          category: safeTrim(input.category),
          purity: safeTrim(input.purity, '22K BIS 916'),
          weightGrams: Number(input.weightGrams),
          price: Math.round(Number(input.price)),
          stock,
          status: computeStockStatus(stock),
          featured: Boolean(input.featured),
          badge: safeTrim(input.badge, 'BIS 916 Hallmarked'),
          sizes: Array.isArray(input.sizes) && input.sizes.length > 0 ? input.sizes : ['Standard Fit'],
          image: safeImages[0],
          images: safeImages,
          gemstones: safeTrim(input.gemstones, 'Hand-selected Precious Stones'),
          description: safeTrim(input.description, 'Bespoke handcrafted 22K gold heirloom piece.'),
          deliveryEstimate: safeTrim(input.deliveryEstimate, 'Insured Vault Dispatch in 3–5 Days'),
        };
        insertProductRow(database, product, maxSort + 10);
        return product;
      });
    },

    updateProduct(id, patch) {
      return withLock(async () => {
        const database = getDb();
        const row = database.prepare('SELECT * FROM products WHERE id = ?').get(id);
        if (!row) {
          const err = new Error('Product not found');
          err.status = 404;
          throw err;
        }
        const existing = mapProductRow(row);
        const merged = {
          ...existing,
          ...patch,
          id: existing.id,
        };
        if (Array.isArray(patch.images)) {
          const normalized = normalizeProductImages(patch.images);
          merged.images = normalized;
          merged.image = normalized[0] || '';
        } else if (typeof patch.image === 'string' && patch.image.trim()) {
          const cleaned = patch.image.trim();
          const rest = normalizeProductImages(existing.images, existing.image).filter(
            (img) => img !== cleaned
          );
          merged.images = [cleaned, ...rest].slice(0, MAX_PRODUCT_IMAGES);
          merged.image = cleaned;
        }
        if (patch.stock !== undefined) {
          const stock = Math.max(0, Math.floor(Number(patch.stock) || 0));
          merged.stock = stock;
          merged.status = computeStockStatus(stock);
        }
        if (patch.price !== undefined) {
          merged.price = Math.round(Number(patch.price));
        }
        if (patch.weightGrams !== undefined) {
          merged.weightGrams = Number(patch.weightGrams);
        }
        const validation = validateProductPayload(merged);
        if (!validation.valid) {
          const err = new Error('Invalid product update');
          err.status = 400;
          err.errors = validation.errors;
          throw err;
        }
        database
          .prepare(
            `UPDATE products SET
              sku = ?, name = ?, craft = ?, category = ?, purity = ?,
              weight_grams = ?, price = ?, stock = ?, status = ?, featured = ?,
              badge = ?, sizes_json = ?, images_json = ?, gemstones = ?,
              description = ?, delivery_estimate = ?
             WHERE id = ?`
          )
          .run(
            merged.sku,
            merged.name,
            merged.craft,
            merged.category,
            merged.purity,
            merged.weightGrams,
            merged.price,
            merged.stock,
            merged.status,
            merged.featured ? 1 : 0,
            merged.badge,
            JSON.stringify(merged.sizes),
            JSON.stringify(merged.images),
            merged.gemstones,
            merged.description,
            merged.deliveryEstimate,
            id
          );
        return merged;
      });
    },

    deleteProduct(id) {
      return withLock(async () => {
        const database = getDb();
        const res = database.prepare('DELETE FROM products WHERE id = ?').run(id);
        if (res.changes === 0) {
          const err = new Error('Product not found');
          err.status = 404;
          throw err;
        }
        return { deleted: id };
      });
    },

    validateAndQuoteOrder(input) {
      return withLock(async () => {
        const validation = validateOrderPayload(input);
        if (!validation.valid) {
          const err = new Error('Invalid order details');
          err.status = 400;
          err.errors = validation.errors;
          throw err;
        }
        const database = getDb();
        const { cleanItems, totals } = resolveOrderItems(database, input.items);
        return { items: cleanItems, totals };
      });
    },

    recordRazorpayIntent({ razorpayOrderId, items, totals, orderSnapshot = null }) {
      return withLock(async () => {
        const cleanOrderId = String(razorpayOrderId || '').trim();
        if (!cleanOrderId) {
          const err = new Error('Missing Razorpay order identifier.');
          err.status = 400;
          throw err;
        }
        const database = getDb();
        const payloadHash = hashOrderQuote(items, totals);
        const snapshotJson = orderSnapshot ? JSON.stringify(orderSnapshot) : null;
        database
          .prepare(
            `INSERT INTO payment_intents (
              razorpay_order_id, expected_total, payload_hash, order_snapshot_json, status, created_at
            ) VALUES (?, ?, ?, ?, 'Created', ?)`
          )
          .run(cleanOrderId, totals.total, payloadHash, snapshotJson, new Date().toISOString());
        return { razorpayOrderId: cleanOrderId, expectedTotal: totals.total, payloadHash };
      });
    },

    fulfillRazorpayWebhook({ razorpayOrderId, razorpayPaymentId }) {
      return withLock(async () => {
        const cleanOrderId = String(razorpayOrderId || '').trim();
        const cleanPaymentId = String(razorpayPaymentId || '').trim();
        if (!cleanOrderId || !cleanPaymentId) {
          const err = new Error('Missing Razorpay webhook payment references.');
          err.status = 400;
          throw err;
        }

        const database = getDb();
        const intent = database
          .prepare('SELECT * FROM payment_intents WHERE razorpay_order_id = ?')
          .get(cleanOrderId);
        if (!intent) {
          return { ignored: true, reason: 'unknown_order' };
        }
        if (intent.status === 'Paid') {
          return { alreadyProcessed: true, orderId: intent.order_id };
        }
        if (!intent.order_snapshot_json) {
          return { ignored: true, reason: 'missing_snapshot' };
        }
        const snapshot = safeParseJson(intent.order_snapshot_json, null);
        if (!snapshot) {
          return { ignored: true, reason: 'invalid_snapshot' };
        }
        return { readySnapshot: snapshot };
      }).then(async (probe) => {
        if (!probe.readySnapshot) return probe;
        return this.completeRazorpayOrder({
          razorpayOrderId,
          razorpayPaymentId,
          orderDetails: probe.readySnapshot,
        });
      });
    },

    completeRazorpayOrder({ razorpayOrderId, razorpayPaymentId, orderDetails }) {
      return withLock(async () => {
        const cleanOrderId = String(razorpayOrderId || '').trim();
        const cleanPaymentId = String(razorpayPaymentId || '').trim();
        if (!cleanOrderId || !cleanPaymentId) {
          const err = new Error('Missing Razorpay order or payment reference.');
          err.status = 400;
          throw err;
        }

        const database = getDb();
        database.exec('BEGIN IMMEDIATE');
        try {
          const intent = database
            .prepare('SELECT * FROM payment_intents WHERE razorpay_order_id = ?')
            .get(cleanOrderId);
          if (!intent) {
            const err = new Error('Unknown or expired Razorpay payment quote.');
            err.status = 400;
            throw err;
          }

          if (intent.status === 'Paid') {
            if (intent.razorpay_payment_id === cleanPaymentId && intent.order_id) {
              const existingRow = database
                .prepare('SELECT * FROM orders WHERE id = ?')
                .get(intent.order_id);
              if (existingRow) {
                database.exec('COMMIT');
                return { order: mapOrderRows(database, [existingRow])[0], alreadyProcessed: true };
              }
            }
            const err = new Error('This Razorpay payment order has already been redeemed.');
            err.status = 409;
            throw err;
          }

          const usedPayment = database
            .prepare('SELECT razorpay_order_id FROM payment_intents WHERE razorpay_payment_id = ?')
            .get(cleanPaymentId);
          if (usedPayment) {
            const err = new Error('This Razorpay payment ID has already been recorded.');
            err.status = 409;
            throw err;
          }

          const validation = validateOrderPayload(orderDetails);
          if (!validation.valid) {
            const err = new Error('Invalid order details');
            err.status = 400;
            err.errors = validation.errors;
            throw err;
          }

          const resolved = resolveOrderItems(database, orderDetails.items);
          const submittedHash = hashOrderQuote(resolved.cleanItems, resolved.totals);
          if (
            resolved.totals.total !== intent.expected_total ||
            submittedHash !== intent.payload_hash
          ) {
            const err = new Error('Order items or total do not match the authorized Razorpay quote.');
            err.status = 400;
            throw err;
          }

          const order = commitNewOrder(
            database,
            {
              ...orderDetails,
              paymentMethod: 'Razorpay (UPI / Cards / NetBanking)',
              paymentStatus: 'Paid',
              razorpayOrderId: cleanOrderId,
              razorpayPaymentId: cleanPaymentId,
            },
            resolved
          );

          database
            .prepare(
              `UPDATE payment_intents
               SET status = 'Paid', razorpay_payment_id = ?, order_id = ?, paid_at = ?
               WHERE razorpay_order_id = ?`
            )
            .run(cleanPaymentId, order.id, new Date().toISOString(), cleanOrderId);

          database.exec('COMMIT');
          return { order, alreadyProcessed: false };
        } catch (err) {
          database.exec('ROLLBACK');
          throw err;
        }
      });
    },

    createOrder(input) {
      return withLock(async () => {
        const validation = validateOrderPayload(input);
        if (!validation.valid) {
          const err = new Error('Invalid order details');
          err.status = 400;
          err.errors = validation.errors;
          throw err;
        }
        const database = getDb();
        database.exec('BEGIN IMMEDIATE');
        try {
          const resolved = resolveOrderItems(database, input.items);
          const order = commitNewOrder(database, input, resolved);
          database.exec('COMMIT');
          return order;
        } catch (err) {
          database.exec('ROLLBACK');
          throw err;
        }
      });
    },

    lookupOrder({ orderId, contact }) {
      return withLock(async () => {
        const cleanId = String(orderId || '').trim().toUpperCase();
        const rawContact = String(contact || '').trim();
        if (!cleanId || !rawContact) {
          const err = new Error('Enter both your Order ID and phone number or email.');
          err.status = 400;
          throw err;
        }

        const database = getDb();
        const row = database.prepare('SELECT * FROM orders WHERE UPPER(id) = ?').get(cleanId);
        if (!row) {
          const err = new Error('No matching order found for that ID and contact.');
          err.status = 404;
          throw err;
        }

        const phoneDigits = rawContact.replace(/\D/g, '').slice(-10);
        const orderPhoneDigits = String(row.phone || '').replace(/\D/g, '').slice(-10);
        const phoneMatch = phoneDigits.length === 10 && phoneDigits === orderPhoneDigits;
        const emailMatch =
          Boolean(row.email) && rawContact.toLowerCase() === String(row.email).trim().toLowerCase();

        if (!phoneMatch && !emailMatch) {
          const err = new Error('No matching order found for that ID and contact.');
          err.status = 404;
          throw err;
        }

        const mapped = mapOrderRows(database, [row])[0];
        return {
          id: mapped.id,
          customerName: mapped.customerName,
          status: mapped.status,
          paymentMethod: mapped.paymentMethod,
          paymentStatus: mapped.paymentStatus,
          createdAt: mapped.createdAt,
          items: mapped.items,
          totals: mapped.totals,
        };
      });
    },

    updateOrderStatus(id, status) {
      return withLock(async () => {
        if (!ORDER_STATUSES.includes(status)) {
          const err = new Error('Unsupported order status');
          err.status = 400;
          throw err;
        }
        const database = getDb();
        database.exec('BEGIN IMMEDIATE');
        try {
          const existing = database.prepare('SELECT * FROM orders WHERE id = ?').get(id);
          if (!existing) {
            const err = new Error('Order not found');
            err.status = 404;
            throw err;
          }

          const wasCancelled = existing.status === 'Cancelled';
          const willCancel = status === 'Cancelled';

          if (wasCancelled !== willCancel) {
            const orderItems = database
              .prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?')
              .all(id);
            const qtyByProduct = new Map();
            for (const item of orderItems) {
              qtyByProduct.set(
                item.product_id,
                (qtyByProduct.get(item.product_id) || 0) + Math.max(1, Number(item.quantity) || 1)
              );
            }

            const getProd = database.prepare('SELECT id, name, stock FROM products WHERE id = ?');
            const setProd = database.prepare('UPDATE products SET stock = ?, status = ? WHERE id = ?');

            for (const [productId, qty] of qtyByProduct.entries()) {
              const prod = getProd.get(productId);
              if (!prod) continue;
              const nextStock = willCancel ? prod.stock + qty : prod.stock - qty;
              if (nextStock < 0) {
                const err = new Error(`Insufficient stock to reopen order for ${prod.name}`);
                err.status = 409;
                throw err;
              }
              setProd.run(nextStock, computeStockStatus(nextStock), productId);
            }
          }

          database.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
          const row = database.prepare('SELECT * FROM orders WHERE id = ?').get(id);
          database.exec('COMMIT');
          return mapOrderRows(database, [row])[0];
        } catch (err) {
          database.exec('ROLLBACK');
          throw err;
        }
      });
    },

    createConsultation(input) {
      return withLock(async () => {
        const validation = validateConsultationPayload(input);
        if (!validation.valid) {
          const err = new Error('Invalid consultation details');
          err.status = 400;
          err.errors = validation.errors;
          throw err;
        }
        const database = getDb();
        const stats = database
          .prepare('SELECT COUNT(*) AS cnt, COALESCE(MAX(seq), 0) AS maxSeq FROM consultations')
          .get();
        const consultation = {
          id: `CON-${101 + Math.max(stats.cnt, stats.maxSeq)}`,
          name: safeTrim(input.name),
          email: safeTrim(input.email),
          phone: safeTrim(input.phone, 'Not provided'),
          atelier: safeTrim(input.atelier, 'Jaipur · Johari Bazaar Haveli'),
          preferredDate: safeTrim(input.preferredDate, 'Flexible'),
          occasion: safeTrim(input.occasion, 'Bespoke Inquiry'),
          message: safeTrim(input.message),
          status: 'New',
          createdAt: new Date().toISOString(),
        };
        database
          .prepare(
            `INSERT INTO consultations (
              id, seq, name, email, phone, atelier, preferred_date, occasion, message, status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            consultation.id,
            stats.maxSeq + 1,
            consultation.name,
            consultation.email,
            consultation.phone,
            consultation.atelier,
            consultation.preferredDate,
            consultation.occasion,
            consultation.message,
            consultation.status,
            consultation.createdAt
          );
        return consultation;
      });
    },

    updateConsultationStatus(id, status) {
      return withLock(async () => {
        if (!CONSULTATION_STATUSES.includes(status)) {
          const err = new Error('Unsupported consultation status');
          err.status = 400;
          throw err;
        }
        const database = getDb();
        const res = database.prepare('UPDATE consultations SET status = ? WHERE id = ?').run(status, id);
        if (res.changes === 0) {
          const err = new Error('Consultation not found');
          err.status = 404;
          throw err;
        }
        const c = database.prepare('SELECT * FROM consultations WHERE id = ?').get(id);
        return {
          id: c.id,
          name: c.name,
          email: c.email,
          phone: c.phone,
          atelier: c.atelier,
          preferredDate: c.preferred_date,
          occasion: c.occasion,
          message: c.message,
          status: c.status,
          createdAt: c.created_at,
        };
      });
    },

    updateRates(input, { repriceCatalog = false } = {}) {
      return withLock(async () => {
        const validation = validateRatesPayload(input);
        if (!validation.valid) {
          const err = new Error('Invalid bullion rate values');
          err.status = 400;
          err.errors = validation.errors;
          throw err;
        }
        const database = getDb();
        const rates = {
          gold24k: Math.round(Number(input.gold24k)),
          gold22k: Math.round(Number(input.gold22k)),
          gold18k: Math.round(Number(input.gold18k)),
          makingPct: Number(input.makingPct),
          updatedAt: new Date().toISOString(),
        };
        database.exec('BEGIN IMMEDIATE');
        try {
          database
            .prepare(
              `INSERT OR REPLACE INTO rates (id, gold24k, gold22k, gold18k, making_pct, updated_at)
               VALUES (1, ?, ?, ?, ?, ?)`
            )
            .run(rates.gold24k, rates.gold22k, rates.gold18k, rates.makingPct, rates.updatedAt);

          if (repriceCatalog) {
            const rows = database.prepare('SELECT id, weight_grams, purity FROM products').all();
            const updatePrice = database.prepare('UPDATE products SET price = ? WHERE id = ?');
            for (const row of rows) {
              const est = calculateMetalEstimate(row.weight_grams, row.purity, rates);
              if (est.estimatedTotal > 0) {
                updatePrice.run(est.estimatedTotal, row.id);
              }
            }
          }
          database.exec('COMMIT');
          return rates;
        } catch (err) {
          database.exec('ROLLBACK');
          throw err;
        }
      });
    },

    createBackupFile(destPath) {
      return withLock(async () => {
        const database = getDb();
        fs.mkdirSync(path.dirname(destPath), { recursive: true });
        if (fs.existsSync(destPath)) {
          fs.unlinkSync(destPath);
        }
        const escaped = String(destPath).replace(/'/g, "''");
        database.exec(`VACUUM INTO '${escaped}'`);
        return destPath;
      });
    },

    addSubscriber(email) {
      return withLock(async () => {
        if (typeof email !== 'string') {
          const err = new Error('Please enter a valid email address.');
          err.status = 400;
          throw err;
        }
        const cleaned = email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
          const err = new Error('Please enter a valid email address.');
          err.status = 400;
          throw err;
        }
        const database = getDb();
        const existing = database
          .prepare('SELECT email, subscribed_at FROM subscribers WHERE email = ?')
          .get(cleaned);
        if (existing) {
          return { email: existing.email, subscribedAt: existing.subscribed_at };
        }
        const entry = { email: cleaned, subscribedAt: new Date().toISOString() };
        database
          .prepare('INSERT INTO subscribers (email, subscribed_at) VALUES (?, ?)')
          .run(entry.email, entry.subscribedAt);
        return entry;
      });
    },

    verifyAdminCredentials(email, password) {
      return withLock(async () => {
        const cleanedEmail = String(email || '').trim().toLowerCase();
        if (!cleanedEmail || !password) return null;
        const database = getDb();
        const admin = database
          .prepare('SELECT * FROM admins WHERE email = ?')
          .get(cleanedEmail);
        if (!admin) return null;
        if (!verifyPassword(password, admin.password_hash)) return null;
        return {
          id: admin.id,
          email: admin.email,
          name: admin.name,
          role: admin.role,
          isDefaultPassword: Boolean(admin.is_default_password),
          tokenVersion: Number(admin.token_version || 1),
        };
      });
    },

    getAdminById(id) {
      return withLock(async () => {
        const database = getDb();
        const admin = database.prepare('SELECT * FROM admins WHERE id = ?').get(id);
        if (!admin) return null;
        return {
          id: admin.id,
          email: admin.email,
          name: admin.name,
          role: admin.role,
          isDefaultPassword: Boolean(admin.is_default_password),
          tokenVersion: Number(admin.token_version || 1),
        };
      });
    },

    updateAdminPassword(id, newPassword) {
      return withLock(async () => {
        const database = getDb();
        const nextHash = hashPassword(newPassword);
        const res = database
          .prepare(
            'UPDATE admins SET password_hash = ?, is_default_password = 0, token_version = COALESCE(token_version, 1) + 1 WHERE id = ?'
          )
          .run(nextHash, id);
        if (res.changes === 0) {
          const err = new Error('Admin account not found.');
          err.status = 404;
          throw err;
        }
        return { updated: true };
      });
    },

    close() {
      if (db) {
        db.close();
        db = null;
      }
    },
  };
}

export const defaultStore = createStore();
