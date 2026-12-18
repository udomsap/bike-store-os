# BIKE STORE OS — Architecture & Cloudflare Production Migration Guide

## 1. Prototype Architecture (Current)
- **Frontend**: Vanilla HTML5 / CSS3 / JavaScript (zero build step, easy for an owner + AI to maintain).
- **Shared Business Logic**: [`js/store.js`](../js/store.js) (`BikeStoreEngine`) is shared by both [`index.html`](../index.html) (Customer Storefront) and [`admin.html`](../admin.html) (Admin Dashboard).
- **Live Sync**: [`js/api-adapter.js`](../js/api-adapter.js) persists to `localStorage` (`bike_store_os_v1`) and listens to browser `storage` events so Admin changes reflect immediately in Storefront and vice versa.

## 2. Production Architecture (Phase 2 — Cloudflare Stack)
Replace `LocalStorageAdapter` with `CloudflareApiAdapter` in `js/api-adapter.js`:
- **Cloudflare Pages**: Hosts `index.html`, `admin.html`, `css/`, `js/`.
- **Cloudflare Workers**: REST API (`/api/v1/*`) + Turnstile verification on Checkout/Register/Login.
- **Cloudflare D1 (SQLite)**:
  - `products (id, sku UNIQUE, barcode NULL, name, slug UNIQUE, brand, category_id, price, compare_at_price, stock, low_stock_threshold, active, specs_json, seo_json, created_at)`
  - `stock_movements (id, product_id, type, qty_delta, balance_after, note, created_at)`
  - `orders (id, customer_id, delivery_method, payment_method, payment_status, status, subtotal, discount, pickup_discount, points_discount, shipping_fee, total, tracking_number, created_at)`
  - `order_items (id, order_id, product_id, sku, name, price, qty)`
  - `customers (id, name, email UNIQUE, phone, address, tier, points, total_spent, joined_at)`
  - `promotions (id, code UNIQUE, name, type, value, min_spend, pickup_only, start_date, end_date, active, usage_count)`
- **Cloudflare R2**: Product images keyed by `products/<SKU>/<filename>.webp` (matches Step 6 of Import Center).
- **Cloudflare Turnstile**: Protects public endpoints (`/api/v1/orders`, `/api/v1/auth/register`).
