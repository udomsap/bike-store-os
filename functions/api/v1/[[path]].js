/**
 * BIKE STORE OS — Cloudflare Pages Functions (Workers API + D1)
 * Served automatically at /api/v1/* on the same origin as the Storefront & Admin.
 */

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

async function ensureSchema(db) {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS store_snapshots (
        id TEXT PRIMARY KEY,
        payload_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`
    )
    .run();
}

export async function onRequest(context) {
  const { request, env, params } = context;
  const path = Array.isArray(params.path) ? params.path.join("/") : (params.path || "");
  const method = request.method.toUpperCase();

  // Health check
  if (path === "health" && method === "GET") {
    return json({
      ok: true,
      service: "bike-store-os-api",
      d1Bound: Boolean(env.DB),
      timestamp: new Date().toISOString()
    });
  }

  // If D1 is not bound yet, return 503 so frontend gracefully falls back to localStorage
  if (!env.DB) {
    return json(
      { ok: false, error: "D1 database binding (DB) is not configured yet." },
      503
    );
  }

  try {
    await ensureSchema(env.DB);

    // GET /api/v1/state — Load live shared store state from D1
    if (path === "state" && method === "GET") {
      const row = await env.DB.prepare("SELECT payload_json, updated_at FROM store_snapshots WHERE id = ?")
        .bind("main")
        .first();
      if (!row) {
        return json({ ok: true, state: null });
      }
      return json({
        ok: true,
        state: JSON.parse(row.payload_json),
        updatedAt: row.updated_at
      });
    }

    // PUT /api/v1/state — Persist shared store state to D1
    if (path === "state" && method === "PUT") {
      const body = await request.json();
      if (!body || typeof body !== "object") {
        return json({ ok: false, error: "Invalid state payload" }, 400);
      }
      const now = new Date().toISOString();
      await env.DB.prepare(
        `INSERT INTO store_snapshots (id, payload_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`
      )
        .bind("main", JSON.stringify(body), now)
        .run();
      return json({ ok: true, updatedAt: now });
    }

    // GET /api/v1/products — Public products endpoint
    if (path === "products" && method === "GET") {
      const row = await env.DB.prepare("SELECT payload_json FROM store_snapshots WHERE id = ?")
        .bind("main")
        .first();
      const state = row ? JSON.parse(row.payload_json) : { products: [] };
      return json({ ok: true, products: state.products || [] });
    }

    // GET /api/v1/orders — Admin orders endpoint
    if (path === "orders" && method === "GET") {
      const row = await env.DB.prepare("SELECT payload_json FROM store_snapshots WHERE id = ?")
        .bind("main")
        .first();
      const state = row ? JSON.parse(row.payload_json) : { orders: [] };
      return json({ ok: true, orders: state.orders || [] });
    }

    return json({ ok: false, error: `Not found: /api/v1/${path}` }, 404);
  } catch (err) {
    return json({ ok: false, error: err.message || "Internal Server Error" }, 500);
  }
}
