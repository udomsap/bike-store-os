# BIKE STORE OS

Complete E-commerce Storefront & Admin Dashboard for a real bicycle parts shop — built with zero-framework HTML5/CSS3/JS and **Cloudflare Pages + Pages Functions (Workers) + Cloudflare D1**.

## Features
- **Customer Storefront (`index.html`)**: Home, Catalog (Category/Brand Filter & Sort), Product Detail, Shopping Cart, Checkout (Shipping vs Store Pickup 5% Discount, Coupons, Loyalty Points, Order Confirmation), Customer Account, Blog, Policies.
- **Admin Dashboard (`admin.html`)**: KPIs & Sales Chart, Product Management (supports legacy items without barcodes), Inventory Management & Stock Ledger, **Stock-In Scanner (Unit / Box / Bundle pack conversion)**, Order Management (with auto-restock on cancel), Customer & Membership, Promotions, Content & SEO (Sitemap + JSON-LD), and **9-Step Excel Import Center**.
- **Cloudflare Backend (`functions/api/v1/[[path]].js` + `schema.sql`)**: Persists live shared state to Cloudflare D1 with automatic `localStorage` fallback when opened offline.

## Quick Deploy to Cloudflare
```bash
npm run db:init
npm run deploy
```
