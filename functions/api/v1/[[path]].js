/**
 * BIKE STORE OS — Cloudflare Pages Functions (Workers API + D1)
 * Served automatically at /api/v1/* on the same origin as the Storefront & Admin.
 *
 * Security & Quota protections:
 * - Normalized D1 tables (products, orders, stock_movements, customers) + lightweight config snapshot
 * - One-time schemaReady check per isolate + automatic migration from legacy 'main' snapshot
 * - Edge caching on public GET /api/v1/products
 * - IP rate limiting on public write/auth endpoints
 * - HMAC-SHA256 Admin Token protection on admin write endpoints (PUT /api/v1/state, GET /api/v1/orders)
 */

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

const PUBLIC_CACHE_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "public, max-age=30, s-maxage=60"
};

let schemaReady = false;
const rateLimitStore = new Map();

function json(data, status = 200, headers = JSON_HEADERS) {
  return new Response(JSON.stringify(data), { status, headers });
}

function getClientIp(request) {
  return (
    request.headers.get("CF-Connecting-IP") ||
    (request.headers.get("X-Forwarded-For") || "").split(",")[0].trim() ||
    "unknown"
  );
}

function checkRateLimit(bucket, key, maxAttempts = 20, windowMs = 60000) {
  const fullKey = `${bucket}:${key}`;
  const now = Date.now();
  const entry = rateLimitStore.get(fullKey);
  if (!entry || entry.resetAt <= now) {
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= maxAttempts) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

function recordRateLimitHit(bucket, key, windowMs = 60000) {
  if (rateLimitStore.size > 2000) rateLimitStore.clear();
  const fullKey = `${bucket}:${key}`;
  const now = Date.now();
  const entry = rateLimitStore.get(fullKey);
  if (!entry || entry.resetAt <= now) {
    rateLimitStore.set(fullKey, { count: 1, resetAt: now + windowMs });
    return;
  }
  entry.count += 1;
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function getAdminPin(env) {
  return String(env.ADMIN_PIN || env.ADMIN_PASSWORD || "").trim();
}

function getSigningSecret(env) {
  return String(env.AUTH_SECRET || getAdminPin(env) || "").trim();
}

async function hmacHex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function createAdminToken(env) {
  const secret = getSigningSecret(env);
  const exp = Date.now() + 24 * 3600000; // 24 hours
  const payload = btoa(JSON.stringify({ role: "admin", exp }));
  const sig = await hmacHex(secret, payload);
  return `${payload}.${sig}`;
}

async function verifyAdminToken(request, env) {
  const adminPin = getAdminPin(env);
  if (!adminPin) return { ok: false, configured: false };
  const token = request.headers.get("X-Admin-Token") || "";
  const parts = token.split(".");
  if (parts.length !== 2) return { ok: false, configured: true };
  const [payload, sig] = parts;
  const expected = await hmacHex(getSigningSecret(env), payload);
  if (!timingSafeEqualStr(sig, expected)) return { ok: false, configured: true };
  try {
    const data = JSON.parse(atob(payload));
    if (data.role !== "admin" || !data.exp || Date.now() > data.exp) {
      return { ok: false, configured: true };
    }
    return { ok: true, configured: true };
  } catch (_) {
    return { ok: false, configured: true };
  }
}

function mapProductRowToJs(row) {
  let packBarcodes = [];
  let specs = {};
  let seo = {};
  try { packBarcodes = JSON.parse(row.pack_barcodes_json || "[]"); } catch (_) {}
  try { specs = JSON.parse(row.specs_json || "{}"); } catch (_) {}
  try { seo = JSON.parse(row.seo_json || "{}"); } catch (_) {}
  return {
    id: row.id,
    sku: row.sku,
    barcode: row.barcode || "",
    packBarcodes,
    name: row.name,
    slug: row.slug,
    brand: row.brand,
    categoryId: row.category_id,
    price: Number(row.price) || 0,
    compareAtPrice: Number(row.compare_at_price) || 0,
    stock: Number(row.stock) || 0,
    lowStockThreshold: Number(row.low_stock_threshold) || 3,
    active: Boolean(row.active),
    featured: Boolean(row.featured),
    bestseller: Boolean(row.bestseller),
    isNew: Boolean(row.is_new),
    soldCount: Number(row.sold_count) || 0,
    image: row.image_url || "",
    imageTone: row.image_tone || "#1e293b",
    description: row.description || "",
    specs,
    seo,
    createdAt: row.created_at
  };
}

function mapOrderRowToJs(row) {
  let items = [];
  try { items = JSON.parse(row.items_json || "[]"); } catch (_) {}
  return {
    id: row.id,
    customerId: row.customer_id || null,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    customerEmail: row.customer_email || "",
    deliveryMethod: row.delivery_method,
    shippingAddress: row.shipping_address || "",
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    status: row.status,
    items,
    subtotal: Number(row.subtotal) || 0,
    discount: Number(row.discount) || 0,
    pickupDiscount: Number(row.pickup_discount) || 0,
    pointsDiscount: Number(row.points_discount) || 0,
    shippingFee: Number(row.shipping_fee) || 0,
    total: Number(row.total) || 0,
    couponCode: row.coupon_code || "",
    trackingNumber: row.tracking_number || "",
    createdAt: row.created_at
  };
}

function mapMovementRowToJs(row) {
  return {
    id: row.id,
    productId: row.product_id,
    sku: row.sku,
    productName: row.product_name,
    type: row.type,
    qty: Number(row.qty) || 0,
    balanceAfter: Number(row.balance_after) || 0,
    note: row.note || "",
    createdAt: row.created_at
  };
}

function mapCustomerRowToJs(row) {
  let pointHistory = [];
  try { pointHistory = JSON.parse(row.point_history_json || "[]"); } catch (_) {}
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    address: row.address || "",
    tier: row.tier || "Member",
    points: Number(row.points) || 0,
    totalSpent: Number(row.total_spent) || 0,
    pointHistory,
    joinedAt: row.joined_at
  };
}

function prepareProductUpsert(db, p) {
  return db.prepare(
    `INSERT INTO products (
      id, sku, barcode, pack_barcodes_json, name, slug, brand, category_id,
      price, compare_at_price, stock, low_stock_threshold, active, featured,
      bestseller, is_new, sold_count, image_url, image_tone, description,
      specs_json, seo_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      sku = excluded.sku,
      barcode = excluded.barcode,
      pack_barcodes_json = excluded.pack_barcodes_json,
      name = excluded.name,
      slug = excluded.slug,
      brand = excluded.brand,
      category_id = excluded.category_id,
      price = excluded.price,
      compare_at_price = excluded.compare_at_price,
      stock = excluded.stock,
      low_stock_threshold = excluded.low_stock_threshold,
      active = excluded.active,
      featured = excluded.featured,
      bestseller = excluded.bestseller,
      is_new = excluded.is_new,
      sold_count = excluded.sold_count,
      image_url = excluded.image_url,
      image_tone = excluded.image_tone,
      description = excluded.description,
      specs_json = excluded.specs_json,
      seo_json = excluded.seo_json`
  ).bind(
    p.id,
    String(p.sku || "").trim(),
    p.barcode || "",
    JSON.stringify(p.packBarcodes || []),
    String(p.name || "").trim(),
    String(p.slug || p.id),
    String(p.brand || "อื่นๆ"),
    String(p.categoryId || "cat-drivetrain"),
    Number(p.price) || 0,
    Number(p.compareAtPrice) || 0,
    Number(p.stock) || 0,
    Number(p.lowStockThreshold) || 3,
    p.active === false ? 0 : 1,
    p.featured ? 1 : 0,
    p.bestseller ? 1 : 0,
    p.isNew ? 1 : 0,
    Number(p.soldCount) || 0,
    p.image || "",
    p.imageTone || "#1e293b",
    p.description || "",
    JSON.stringify(p.specs || {}),
    JSON.stringify(p.seo || {}),
    p.createdAt || new Date().toISOString()
  );
}

function prepareOrderUpsert(db, o) {
  return db.prepare(
    `INSERT INTO orders (
      id, customer_id, customer_name, customer_phone, customer_email,
      delivery_method, shipping_address, payment_method, payment_status, status,
      items_json, subtotal, discount, pickup_discount, points_discount,
      shipping_fee, total, coupon_code, tracking_number, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      payment_status = excluded.payment_status,
      status = excluded.status,
      tracking_number = excluded.tracking_number`
  ).bind(
    o.id,
    o.customerId || null,
    o.customerName || "",
    o.customerPhone || "",
    o.customerEmail || "",
    o.deliveryMethod || "shipping",
    o.shippingAddress || "",
    o.paymentMethod || "promptpay",
    o.paymentStatus || "pending",
    o.status || "pending",
    JSON.stringify(o.items || []),
    Number(o.subtotal) || 0,
    Number(o.discount) || 0,
    Number(o.pickupDiscount) || 0,
    Number(o.pointsDiscount) || 0,
    Number(o.shippingFee) || 0,
    Number(o.total) || 0,
    o.couponCode || "",
    o.trackingNumber || "",
    o.createdAt || new Date().toISOString()
  );
}

function prepareMovementInsert(db, m) {
  return db.prepare(
    `INSERT OR IGNORE INTO stock_movements (
      id, product_id, sku, product_name, type, qty, balance_after, note, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    m.id,
    m.productId,
    m.sku,
    m.productName,
    m.type,
    Number(m.qty) || 0,
    Number(m.balanceAfter) || 0,
    m.note || "",
    m.createdAt || new Date().toISOString()
  );
}

function prepareCustomerUpsert(db, c) {
  return db.prepare(
    `INSERT INTO customers (
      id, name, email, phone, address, tier, points, total_spent, point_history_json, joined_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      phone = excluded.phone,
      address = excluded.address,
      tier = excluded.tier,
      points = excluded.points,
      total_spent = excluded.total_spent,
      point_history_json = excluded.point_history_json`
  ).bind(
    c.id,
    c.name || "",
    String(c.email || "").trim().toLowerCase(),
    c.phone || "",
    c.address || "",
    c.tier || "Member",
    Number(c.points) || 0,
    Number(c.totalSpent) || 0,
    JSON.stringify(c.pointHistory || []),
    c.joinedAt || new Date().toISOString()
  );
}

function extractConfigPayload(body) {
  return {
    shopInfo: body.shopInfo || {},
    categories: body.categories || [],
    brands: body.brands || [],
    promotions: body.promotions || [],
    banners: body.banners || [],
    articles: body.articles || [],
    salesHistory7Days: body.salesHistory7Days || []
  };
}

async function runBatched(db, stmts, chunkSize = 40) {
  for (let i = 0; i < stmts.length; i += chunkSize) {
    await db.batch(stmts.slice(i, i + chunkSize));
  }
}

async function syncNormalizedState(db, body) {
  const now = new Date().toISOString();
  const configPayload = extractConfigPayload(body);

  const products = Array.isArray(body.products) ? body.products.slice(0, 500) : [];
  const orders = Array.isArray(body.orders) ? body.orders.slice(0, 500) : [];
  const movements = Array.isArray(body.stockMovements) ? body.stockMovements.slice(0, 500) : [];
  const customers = Array.isArray(body.customers) ? body.customers.slice(0, 500) : [];

  const existingProdIds = (await db.prepare("SELECT id FROM products").all()).results.map((r) => r.id);
  const nextProdIdSet = new Set(products.map((p) => p.id));
  const deletedProdIds = existingProdIds.filter((id) => !nextProdIdSet.has(id));

  const stmts = [
    db.prepare(
      `INSERT INTO store_snapshots (id, payload_json, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`
    ).bind("config", JSON.stringify(configPayload), now),
    ...deletedProdIds.map((id) => db.prepare("DELETE FROM products WHERE id = ?").bind(id)),
    ...products.map((p) => prepareProductUpsert(db, p)),
    ...orders.map((o) => prepareOrderUpsert(db, o)),
    ...movements.map((m) => prepareMovementInsert(db, m)),
    ...customers.map((c) => prepareCustomerUpsert(db, c))
  ];

  await runBatched(db, stmts, 40);
  return now;
}

async function ensureSchema(db) {
  if (schemaReady) return;
  try {
    const chk = await db.prepare(
      "SELECT (SELECT COUNT(*) FROM sqlite_master WHERE type='index' AND name='idx_orders_created') AS has_idx, (SELECT image_tone FROM products LIMIT 1) AS tone_col"
    ).first();
    if (chk && chk.has_idx > 0) {
      schemaReady = true;
      return;
    }
  } catch (_) {}

  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS store_snapshots (
      id TEXT PRIMARY KEY,
      payload_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      sku TEXT NOT NULL UNIQUE,
      barcode TEXT,
      pack_barcodes_json TEXT DEFAULT '[]',
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      brand TEXT NOT NULL,
      category_id TEXT NOT NULL,
      price REAL NOT NULL DEFAULT 0,
      compare_at_price REAL DEFAULT 0,
      stock INTEGER NOT NULL DEFAULT 0,
      low_stock_threshold INTEGER DEFAULT 3,
      active INTEGER NOT NULL DEFAULT 1,
      featured INTEGER NOT NULL DEFAULT 0,
      bestseller INTEGER NOT NULL DEFAULT 0,
      is_new INTEGER NOT NULL DEFAULT 0,
      sold_count INTEGER NOT NULL DEFAULT 0,
      image_url TEXT DEFAULT '',
      image_tone TEXT DEFAULT '#1e293b',
      description TEXT DEFAULT '',
      specs_json TEXT DEFAULT '{}',
      seo_json TEXT DEFAULT '{}',
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS stock_movements (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      sku TEXT NOT NULL,
      product_name TEXT NOT NULL,
      type TEXT NOT NULL,
      qty INTEGER NOT NULL,
      balance_after INTEGER NOT NULL,
      note TEXT DEFAULT '',
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      customer_id TEXT,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT DEFAULT '',
      delivery_method TEXT NOT NULL,
      shipping_address TEXT DEFAULT '',
      payment_method TEXT NOT NULL,
      payment_status TEXT NOT NULL DEFAULT 'pending',
      status TEXT NOT NULL DEFAULT 'pending',
      items_json TEXT NOT NULL,
      subtotal REAL NOT NULL,
      discount REAL DEFAULT 0,
      pickup_discount REAL DEFAULT 0,
      points_discount REAL DEFAULT 0,
      shipping_fee REAL DEFAULT 0,
      total REAL NOT NULL,
      coupon_code TEXT DEFAULT '',
      tracking_number TEXT DEFAULT '',
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      address TEXT DEFAULT '',
      tier TEXT NOT NULL DEFAULT 'Member',
      points INTEGER NOT NULL DEFAULT 0,
      total_spent REAL NOT NULL DEFAULT 0,
      point_history_json TEXT DEFAULT '[]',
      joined_at TEXT NOT NULL
    )`)
  ]);

  try {
    await db.prepare("ALTER TABLE products ADD COLUMN image_tone TEXT DEFAULT '#1e293b'").run();
  } catch (_) {}

  await db.batch([
    db.prepare("CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_products_active_created ON products(active, created_at DESC)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_stock_movements_created ON stock_movements(created_at DESC)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id, created_at DESC)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_customers_email ON customers(email)")
  ]);

  // One-time automatic migration from legacy single-row 'main' snapshot into normalized tables
  const configExists = await db.prepare("SELECT id FROM store_snapshots WHERE id = 'config'").first();
  if (!configExists) {
    const legacyRow = await db.prepare("SELECT payload_json FROM store_snapshots WHERE id = 'main'").first();
    if (legacyRow && legacyRow.payload_json) {
      try {
        const legacy = JSON.parse(legacyRow.payload_json);
        await syncNormalizedState(db, legacy);
      } catch (_) {}
    }
  }

  schemaReady = true;
}

function computeTier(totalSpent) {
  if (totalSpent >= 100000) return "Platinum";
  if (totalSpent >= 40000) return "Gold";
  if (totalSpent >= 15000) return "Silver";
  return "Member";
}

export async function onRequest(context) {
  const { request, env, params } = context;
  const path = Array.isArray(params.path) ? params.path.join("/") : (params.path || "");
  const method = request.method.toUpperCase();

  if (path === "health" && method === "GET") {
    return json({
      ok: true,
      service: "bike-store-os-api",
      d1Bound: Boolean(env.DB),
      adminConfigured: Boolean(getAdminPin(env)),
      timestamp: new Date().toISOString()
    });
  }

  if (!env.DB) {
    return json(
      { ok: false, error: "D1 database binding (DB) is not configured yet." },
      503
    );
  }

  try {
    await ensureSchema(env.DB);

    // GET /api/v1/admin/session — Check whether admin token is valid & ADMIN_PIN is configured
    if (path === "admin/session" && method === "GET") {
      const auth = await verifyAdminToken(request, env);
      return json({ ok: true, authenticated: auth.ok, configured: auth.configured });
    }

    // POST /api/v1/admin/login — Issue HMAC-signed Admin token
    if (path === "admin/login" && method === "POST") {
      const ip = getClientIp(request);
      const rl = checkRateLimit("admin_login", ip, 10, 60000);
      if (!rl.allowed) {
        return json(
          { ok: false, error: `ลองรหัสผ่านผิดพลาดบ่อยเกินไป กรุณารอ ${rl.retryAfterSec} วินาที` },
          429,
          { ...JSON_HEADERS, "Retry-After": String(rl.retryAfterSec) }
        );
      }

      const expectedPin = getAdminPin(env);
      if (!expectedPin) {
        return json(
          {
            ok: false,
            code: "ADMIN_PIN_NOT_SET",
            error: "ยังไม่ได้ตั้งค่า ADMIN_PIN ใน Cloudflare Pages Environment Variables"
          },
          503
        );
      }

      const body = await request.json();
      const pin = String(body?.pin || body?.password || "").trim();
      if (!timingSafeEqualStr(pin, expectedPin)) {
        recordRateLimitHit("admin_login", ip, 60000);
        return json({ ok: false, error: "รหัสผ่านแอดมิน (ADMIN_PIN) ไม่ถูกต้อง" }, 401);
      }

      const token = await createAdminToken(env);
      return json({ ok: true, token });
    }

    // GET /api/v1/products — Public products endpoint with Cloudflare Edge caching
    if (path === "products" && method === "GET") {
      const rows = await env.DB.prepare(
        "SELECT * FROM products WHERE active = 1 ORDER BY created_at DESC LIMIT 500"
      ).all();
      return json({ ok: true, products: rows.results.map(mapProductRowToJs) }, 200, PUBLIC_CACHE_HEADERS);
    }

    // GET /api/v1/state — Load bounded normalized state in one D1 batch
    if (path === "state" && method === "GET") {
      const [cfgRes, prodRes, ordRes, movRes, custRes] = await env.DB.batch([
        env.DB.prepare("SELECT payload_json, updated_at FROM store_snapshots WHERE id = 'config'"),
        env.DB.prepare("SELECT * FROM products ORDER BY created_at DESC LIMIT 500"),
        env.DB.prepare("SELECT * FROM orders ORDER BY created_at DESC LIMIT 300"),
        env.DB.prepare("SELECT * FROM stock_movements ORDER BY created_at DESC LIMIT 300"),
        env.DB.prepare("SELECT * FROM customers ORDER BY joined_at DESC LIMIT 500")
      ]);

      const cfgRow = cfgRes.results[0];
      if (!cfgRow && prodRes.results.length === 0) {
        return json({ ok: true, state: null });
      }

      let cfg = {};
      try { cfg = cfgRow ? JSON.parse(cfgRow.payload_json) : {}; } catch (_) {}

      return json({
        ok: true,
        state: {
          shopInfo: cfg.shopInfo || {},
          categories: cfg.categories || [],
          brands: cfg.brands || [],
          promotions: cfg.promotions || [],
          banners: cfg.banners || [],
          articles: cfg.articles || [],
          salesHistory7Days: cfg.salesHistory7Days || [],
          products: prodRes.results.map(mapProductRowToJs),
          orders: ordRes.results.map(mapOrderRowToJs),
          stockMovements: movRes.results.map(mapMovementRowToJs),
          customers: custRes.results.map(mapCustomerRowToJs)
        },
        updatedAt: cfgRow?.updated_at || new Date().toISOString()
      });
    }

    // PUT /api/v1/state — Admin-only normalized state sync
    if (path === "state" && method === "PUT") {
      const auth = await verifyAdminToken(request, env);
      if (!auth.configured) {
        return json(
          {
            ok: false,
            code: "ADMIN_PIN_NOT_SET",
            error: "ยังไม่ได้ตั้งค่า ADMIN_PIN ใน Cloudflare Pages Environment Variables"
          },
          503
        );
      }
      if (!auth.ok) {
        return json({ ok: false, error: "Unauthorized: กรุณาเข้าสู่ระบบแอดมินก่อนบันทึกข้อมูล" }, 401);
      }

      const body = await request.json();
      if (!body || typeof body !== "object") {
        return json({ ok: false, error: "Invalid state payload" }, 400);
      }
      const updatedAt = await syncNormalizedState(env.DB, body);
      return json({ ok: true, updatedAt });
    }

    // POST /api/v1/orders — Public Storefront Checkout (server-validated, atomic D1 batch)
    if (path === "orders" && method === "POST") {
      const ip = getClientIp(request);
      const rl = checkRateLimit("checkout", ip, 15, 60000);
      if (!rl.allowed) {
        return json(
          { ok: false, error: `ทำรายการสั่งซื้อถี่เกินไป กรุณารอ ${rl.retryAfterSec} วินาที` },
          429,
          { ...JSON_HEADERS, "Retry-After": String(rl.retryAfterSec) }
        );
      }
      recordRateLimitHit("checkout", ip, 60000);

      const body = await request.json();
      const rawItems = Array.isArray(body?.items) ? body.items : [];
      if (rawItems.length === 0 || rawItems.length > 50) {
        return json({ ok: false, error: "ตะกร้าสินค้าว่างเปล่าหรือไม่ถูกต้อง" }, 400);
      }

      const deliveryMethod = body.deliveryMethod === "pickup" ? "pickup" : "shipping";
      const customerName = String(body.customerName || "").trim();
      const customerPhone = String(body.customerPhone || "").trim();
      if (!customerName || !customerPhone) {
        return json({ ok: false, error: "กรุณาระบุชื่อและเบอร์โทรศัพท์ผู้รับ" }, 400);
      }

      const [cfgRow, prodRows] = await env.DB.batch([
        env.DB.prepare("SELECT payload_json FROM store_snapshots WHERE id = 'config'"),
        env.DB.prepare("SELECT * FROM products WHERE active = 1 LIMIT 500")
      ]);
      const cfg = cfgRow.results[0] ? JSON.parse(cfgRow.results[0].payload_json) : {};
      const shopInfo = cfg.shopInfo || {
        pickupDiscountRate: 0.05,
        freeShippingThreshold: 2500,
        shippingFee: 60,
        pointsPerBaht: 0.02,
        bahtPerPoint: 1
      };
      const promotions = Array.isArray(cfg.promotions) ? cfg.promotions : [];
      const prodMap = new Map(prodRows.results.map((r) => [r.id, mapProductRowToJs(r)]));

      const lines = [];
      let subtotal = 0;
      for (const reqItem of rawItems) {
        const qty = Math.floor(Number(reqItem.qty) || 0);
        const p = prodMap.get(reqItem.productId);
        if (!p || qty <= 0) {
          return json({ ok: false, error: "พบรายการสินค้าที่ไม่ถูกต้องในตะกร้า" }, 400);
        }
        if (p.stock < qty) {
          return json({ ok: false, error: `สินค้า "${p.name}" คงเหลือไม่เพียงพอ (${p.stock} ชิ้น)` }, 409);
        }
        lines.push({ product: p, qty });
        subtotal += p.price * qty;
      }

      const pickupDiscount =
        deliveryMethod === "pickup"
          ? Math.round(subtotal * (Number(shopInfo.pickupDiscountRate) || 0.05))
          : 0;

      let couponDiscount = 0;
      let appliedPromo = null;
      const code = String(body.couponCode || "").trim().toUpperCase();
      if (code) {
        const promo = promotions.find((pr) => String(pr.code || "").toUpperCase() === code && pr.active);
        if (promo && (!promo.pickupOnly || deliveryMethod === "pickup") && subtotal >= Number(promo.minSpend || 0)) {
          appliedPromo = promo;
          couponDiscount =
            promo.type === "percent"
              ? Math.round((subtotal * Number(promo.value || 0)) / 100)
              : Math.min(Number(promo.value || 0), subtotal);
        }
      }

      const shippingFee =
        deliveryMethod === "pickup" || subtotal === 0 || subtotal >= (Number(shopInfo.freeShippingThreshold) || 2500)
          ? 0
          : (Number(shopInfo.shippingFee) || 60);

      let customer = null;
      if (body.customerId) {
        const cRow = await env.DB.prepare("SELECT * FROM customers WHERE id = ?").bind(body.customerId).first();
        if (cRow) customer = mapCustomerRowToJs(cRow);
      }

      const maxPoints = customer ? Math.min(customer.points, Math.max(0, subtotal - pickupDiscount - couponDiscount)) : 0;
      const validPoints = Math.max(0, Math.min(Math.floor(Number(body.redeemPoints) || 0), maxPoints));
      const pointsDiscount = validPoints * (Number(shopInfo.bahtPerPoint) || 1);

      const total = Math.max(0, subtotal - pickupDiscount - couponDiscount - pointsDiscount + shippingFee);
      const pointsToEarn = Math.floor(total * (Number(shopInfo.pointsPerBaht) || 0.02));

      const now = new Date();
      const datePart = now.toISOString().slice(0, 10).replace(/-/g, "");
      const randSuffix = crypto.randomUUID().slice(0, 4).toUpperCase();
      const orderId = body.orderId || `BS-${datePart}-${randSuffix}`;

      const order = {
        id: orderId,
        customerId: customer ? customer.id : null,
        customerName,
        customerPhone,
        customerEmail: String(body.customerEmail || "").trim(),
        deliveryMethod,
        shippingAddress:
          deliveryMethod === "pickup"
            ? "รับสินค้าที่หน้าร้าน (พระราม 9)"
            : String(body.shippingAddress || "").trim(),
        paymentMethod: String(body.paymentMethod || "promptpay"),
        paymentStatus: body.paymentMethod === "credit_card" ? "paid" : "pending",
        status: "pending",
        items: lines.map((l) => ({
          productId: l.product.id,
          sku: l.product.sku,
          name: l.product.name,
          price: l.product.price,
          qty: l.qty
        })),
        subtotal,
        discount: couponDiscount,
        pickupDiscount,
        pointsDiscount,
        shippingFee,
        total,
        couponCode: appliedPromo ? appliedPromo.code : "",
        trackingNumber: "",
        createdAt: now.toISOString()
      };

      const stmts = [prepareOrderUpsert(env.DB, order)];
      for (const l of lines) {
        const balanceAfter = l.product.stock - l.qty;
        stmts.push(
          env.DB.prepare("UPDATE products SET stock = stock - ?, sold_count = sold_count + ? WHERE id = ? AND stock >= ?")
            .bind(l.qty, l.qty, l.product.id, l.qty)
        );
        stmts.push(
          prepareMovementInsert(env.DB, {
            id: "mv-" + crypto.randomUUID().slice(0, 10),
            productId: l.product.id,
            sku: l.product.sku,
            productName: l.product.name,
            type: "out",
            qty: -l.qty,
            balanceAfter,
            note: `คำสั่งซื้อ #${orderId}`,
            createdAt: now.toISOString()
          })
        );
      }

      if (appliedPromo) {
        appliedPromo.usageCount = (Number(appliedPromo.usageCount) || 0) + 1;
        stmts.push(
          env.DB.prepare(
            "INSERT INTO store_snapshots (id, payload_json, updated_at) VALUES ('config', ?, ?) ON CONFLICT(id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at"
          ).bind(JSON.stringify(cfg), now.toISOString())
        );
      }

      if (customer) {
        if (validPoints > 0) {
          customer.points -= validPoints;
          customer.pointHistory.unshift({
            id: "ph-" + Date.now().toString(36) + "r",
            date: now.toISOString(),
            type: "redeem",
            points: -validPoints,
            note: `ใช้คะแนนส่วนลดคำสั่งซื้อ #${orderId}`
          });
        }
        if (pointsToEarn > 0) {
          customer.points += pointsToEarn;
          customer.pointHistory.unshift({
            id: "ph-" + Date.now().toString(36) + "e",
            date: now.toISOString(),
            type: "earn",
            points: pointsToEarn,
            note: `ได้รับคะแนนจากคำสั่งซื้อ #${orderId}`
          });
        }
        customer.totalSpent += order.total;
        customer.tier = computeTier(customer.totalSpent);
        stmts.push(prepareCustomerUpsert(env.DB, customer));
      }

      await env.DB.batch(stmts);
      return json({ ok: true, order, customer });
    }

    // POST /api/v1/customers — Public registration or profile update (single-row indexed write)
    if (path === "customers" && method === "POST") {
      const ip = getClientIp(request);
      const rl = checkRateLimit("customers", ip, 15, 60000);
      if (!rl.allowed) {
        return json(
          { ok: false, error: `ทำรายการถี่เกินไป กรุณารอ ${rl.retryAfterSec} วินาที` },
          429,
          { ...JSON_HEADERS, "Retry-After": String(rl.retryAfterSec) }
        );
      }
      recordRateLimitHit("customers", ip, 60000);

      const body = await request.json();
      if (body.action === "update" && body.id) {
        const existing = await env.DB.prepare("SELECT * FROM customers WHERE id = ?").bind(body.id).first();
        if (!existing) return json({ ok: false, error: "ไม่พบข้อมูลสมาชิก" }, 404);
        const mapped = mapCustomerRowToJs(existing);
        mapped.name = String(body.name || mapped.name).trim();
        mapped.phone = String(body.phone || mapped.phone).trim();
        mapped.address = String(body.address ?? mapped.address).trim();
        await prepareCustomerUpsert(env.DB, mapped).run();
        return json({ ok: true, customer: mapped });
      }

      const email = String(body.email || "").trim().toLowerCase();
      const name = String(body.name || "").trim();
      const phone = String(body.phone || "").trim();
      if (!email || !name || !phone) {
        return json({ ok: false, error: "กรุณากรอกชื่อ อีเมล และเบอร์โทรให้ครบ" }, 400);
      }
      const dup = await env.DB.prepare("SELECT id FROM customers WHERE email = ?").bind(email).first();
      if (dup) return json({ ok: false, error: "อีเมลนี้ถูกใช้งานแล้ว" }, 409);

      const nowIso = new Date().toISOString();
      const customer = {
        id: body.id || "cust-" + Date.now().toString(36),
        name,
        email,
        phone,
        address: String(body.address || "").trim(),
        tier: "Member",
        points: 100,
        totalSpent: 0,
        joinedAt: nowIso,
        pointHistory: [
          { id: "ph-welcome", date: nowIso, type: "earn", points: 100, note: "โบนัสสมัครสมาชิกใหม่" }
        ]
      };
      await prepareCustomerUpsert(env.DB, customer).run();
      return json({ ok: true, customer });
    }

    // GET /api/v1/orders — Admin-only orders endpoint
    if (path === "orders" && method === "GET") {
      const auth = await verifyAdminToken(request, env);
      if (!auth.ok) {
        return json({ ok: false, error: "Unauthorized" }, auth.configured ? 401 : 503);
      }
      const rows = await env.DB.prepare("SELECT * FROM orders ORDER BY created_at DESC LIMIT 300").all();
      return json({ ok: true, orders: rows.results.map(mapOrderRowToJs) });
    }

    return json({ ok: false, error: `Not found: /api/v1/${path}` }, 404);
  } catch (err) {
    return json({ ok: false, error: err.message || "Internal Server Error" }, 500);
  }
}
