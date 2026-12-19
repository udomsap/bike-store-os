/**
 * BIKE STORE OS — Customer Storefront Controller
 * Covers: Home, Product Listing (Filter/Sort/Search), Product Detail,
 * Shopping Cart, Checkout (Shipping vs Store Pickup Discount, Coupons, Points),
 * Customer Account (Register/Login/Orders/Points), and Info/Policy/Blog Pages.
 */

(function () {
  const Store = window.BikeStore;

  const ui = {
    route: "home",       // home | catalog | product | cart | checkout | account | blog | info
    productId: null,
    infoPage: "about",   // about | contact | shipping | return | privacy
    search: "",
    categoryId: "all",
    brand: "all",
    sort: "popular",     // popular | price_asc | price_desc | newest
    bannerIdx: 0,
    checkout: {
      deliveryMethod: "shipping", // shipping | pickup
      paymentMethod: "promptpay",
      couponCode: "",
      redeemPoints: 0,
      customerName: "",
      customerPhone: "",
      customerEmail: "",
      shippingAddress: ""
    },
    pdpQty: 1,
    lastOrder: null,
    accountTab: "orders", // orders | profile | points
    authMode: "login",    // login | register
    activeArticleId: null
  };

  function navigate(route, params = {}) {
    ui.route = route;
    if (params.productId !== undefined) { ui.productId = params.productId; ui.pdpQty = 1; }
    if (params.categoryId !== undefined) ui.categoryId = params.categoryId;
    if (params.brand !== undefined) ui.brand = params.brand;
    if (params.sort !== undefined) ui.sort = params.sort;
    if (params.infoPage !== undefined) ui.infoPage = params.infoPage;
    if (params.articleId !== undefined) ui.activeArticleId = params.articleId;
    window.scrollTo({ top: 0, behavior: "smooth" });
    render();
  }

  function getCategorySvg(catId) {
    const svgs = {
      "cat-drivetrain": `<svg viewBox="0 0 64 64" width="54" height="54" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="32" cy="32" r="18"/><circle cx="32" cy="32" r="6"/><path d="M32 8v6M32 50v6M8 32h6M50 32h6M15 15l4 4M45 45l4 4M49 15l-4 4M19 45l-4 4"/></svg>`,
      "cat-tires": `<svg viewBox="0 0 64 64" width="54" height="54" fill="none" stroke="currentColor" stroke-width="3"><circle cx="32" cy="32" r="22"/><circle cx="32" cy="32" r="13" stroke-dasharray="4 4"/><circle cx="32" cy="32" r="4"/></svg>`,
      "cat-brakes": `<svg viewBox="0 0 64 64" width="54" height="54" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="32" cy="32" r="21"/><circle cx="32" cy="32" r="8"/><path d="M32 11l5 13M53 32l-13 5M32 53l-5-13M11 32l13-5"/></svg>`,
      "cat-wheels": `<svg viewBox="0 0 64 64" width="54" height="54" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="32" cy="32" r="22"/><circle cx="32" cy="32" r="5"/><path d="M32 10v17M32 37v17M10 32h17M37 32h17M16.5 16.5l12 12M35.5 35.5l12 12M47.5 16.5l-12 12M28.5 35.5l-12 12"/></svg>`,
      "cat-cockpit": `<svg viewBox="0 0 64 64" width="54" height="54" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M12 24c6-8 34-8 40 0M32 18v26M22 44h20"/></svg>`,
      "cat-tools": `<svg viewBox="0 0 64 64" width="54" height="54" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M43 13a10 10 0 0 0-12 13L15 42a4 4 0 1 0 6 6l16-16a10 10 0 0 0 13-12l-6 6-5-5 6-6z"/></svg>`,
      "cat-accessories": `<svg viewBox="0 0 64 64" width="54" height="54" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="18" y="10" width="28" height="44" rx="6"/><rect x="23" y="16" width="18" height="22" rx="2"/><circle cx="32" cy="46" r="2.5"/></svg>`
    };
    return svgs[catId] || svgs["cat-drivetrain"];
  }

  function renderProductVisual(p, heightStyle = "", compact = false) {
    if (p.image) {
      return `<img src="${p.image}" alt="${p.name}" style="${heightStyle}" />`;
    }
    return `
      <div class="sf-product-placeholder" style="background: linear-gradient(135deg, ${p.imageTone || "#1e293b"}, #0f172a); ${heightStyle}">
        <div style="opacity:0.9;color:#f8fafc;transform:scale(${compact ? "0.62" : "1"});">${getCategorySvg(p.categoryId)}</div>
        ${compact ? "" : `<span class="sku-tag">${p.brand.toUpperCase()} · ${p.sku}</span>`}
      </div>
    `;
  }

  function renderProductCard(p) {
    const outOfStock = p.stock <= 0;
    const lowStock = p.stock > 0 && p.stock <= p.lowStockThreshold;
    return `
      <article class="sf-product-card">
        <div class="sf-product-thumb" data-action="view-product" data-id="${p.id}">
          ${renderProductVisual(p)}
          <div class="sf-product-badges">
            ${p.isNew ? `<span class="badge badge-info">ใหม่</span>` : ""}
            ${p.bestseller ? `<span class="badge badge-accent">ขายดี</span>` : ""}
            ${outOfStock ? `<span class="badge badge-danger">สินค้าหมด</span>` : lowStock ? `<span class="badge badge-warning">เหลือ ${p.stock} ชิ้น</span>` : ""}
          </div>
        </div>
        <div class="sf-product-body">
          <div class="sf-product-brand">${p.brand}</div>
          <h3 class="sf-product-title" data-action="view-product" data-id="${p.id}">${p.name}</h3>
          <div class="sf-product-meta">
            <span class="mono">${p.sku}</span>
            <span>${outOfStock ? "หมดชั่วคราว" : `พร้อมส่ง ${p.stock} ชิ้น`}</span>
          </div>
          <div class="sf-product-price-row">
            <span class="sf-price">${Store.formatTHB(p.price)}</span>
            ${p.compareAtPrice > p.price ? `<span class="sf-price-compare">${Store.formatTHB(p.compareAtPrice)}</span>` : ""}
          </div>
          <button class="btn ${outOfStock ? "btn-outline" : "btn-dark"} btn-sm" style="width:100%"
            data-action="add-cart" data-id="${p.id}" ${outOfStock ? "disabled" : ""}>
            ${outOfStock ? "สินค้าหมดสต็อก" : "+ เพิ่มลงตะกร้า"}
          </button>
        </div>
      </article>
    `;
  }

  /* =========================================================
     PAGE RENDERERS
     ========================================================= */
  function renderHome() {
    const activeProducts = Store.state.products.filter((p) => p.active);
    const activeBanners = Store.state.banners.filter((b) => b.active);
    const banner = activeBanners[ui.bannerIdx % Math.max(1, activeBanners.length)] || {
      badge: "VELOCRAFT",
      title: Store.state.shopInfo.name,
      subtitle: Store.state.shopInfo.tagline,
      ctaText: "ดูสินค้าทั้งหมด"
    };

    const featured = activeProducts.filter((p) => p.featured).slice(0, 4);
    const bestsellers = [...activeProducts].sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0)).slice(0, 4);
    const newest = [...activeProducts].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 4);

    return `
      <section class="sf-hero">
        <div>
          <span class="sf-hero-badge">${banner.badge || "PROMOTION"}</span>
          <h1>${banner.title}</h1>
          <p>${banner.subtitle}</p>
          <div class="sf-hero-actions">
            <button class="btn btn-primary btn-lg" data-nav="catalog">${banner.ctaText || "เลือกซื้อสินค้า"}</button>
            <button class="btn btn-outline btn-lg" style="background:rgba(255,255,255,0.08);color:#fff;border-color:rgba(255,255,255,0.25);" data-nav="info" data-info="contact">
              ดูแผนที่ & เวลาเปิดหน้าร้าน
            </button>
          </div>
          ${activeBanners.length > 1 ? `
            <div style="margin-top:18px;display:flex;gap:8px;">
              ${activeBanners.map((_, i) => `
                <button data-action="switch-banner" data-idx="${i}" style="width:${i === ui.bannerIdx ? "28px" : "10px"};height:6px;border-radius:99px;border:none;cursor:pointer;background:${i === ui.bannerIdx ? "var(--accent)" : "rgba(255,255,255,0.35)"};"></button>
              `).join("")}
            </div>
          ` : ""}
        </div>
        <div class="sf-hero-card">
          <div class="sf-hero-stat"><span>อะไหล่พร้อมจำหน่าย</span><strong>${activeProducts.length} รายการ</strong></div>
          <div class="sf-hero-stat"><span>รับสินค้าที่หน้าร้าน</span><strong style="color:#ff8a70;">ลดเพิ่ม 5% ทันที</strong></div>
          <div class="sf-hero-stat"><span>ส่งฟรีทั่วประเทศ</span><strong>เมื่อครบ ${Store.formatTHB(Store.state.shopInfo.freeShippingThreshold)}</strong></div>
          <div class="sf-hero-stat"><span>โค้ดส่วนลดแนะนำ</span><strong class="mono" style="color:#4ade80;">BIKE500 / PICKUP10</strong></div>
        </div>
      </section>

      <section class="sf-section">
        <div class="sf-section-head">
          <div>
            <h2>หมวดหมู่อะไหล่จักรยาน</h2>
            <p>เลือกชมอะไหล่แยกตามระบบการใช้งาน</p>
          </div>
          <button class="btn btn-ghost btn-sm" data-nav="catalog">ดูทั้งหมด →</button>
        </div>
        <div class="sf-cat-grid">
          ${Store.state.categories.map((cat) => {
            const count = activeProducts.filter((p) => p.categoryId === cat.id).length;
            return `
              <button class="sf-cat-card" data-action="filter-cat" data-cat="${cat.id}">
                <span class="sf-cat-icon">${cat.icon}</span>
                <span class="sf-cat-name">${cat.name}</span>
                <span class="sf-cat-count">${count} รายการ</span>
              </button>
            `;
          }).join("")}
        </div>
      </section>

      <section class="sf-section">
        <div class="sf-section-head">
          <div><h2>สินค้าแนะนำ (Featured)</h2><p>อะไหล่คุณภาพคัดสรรโดยช่างประจำร้าน</p></div>
          <button class="btn btn-ghost btn-sm" data-nav="catalog">ดูทั้งหมด →</button>
        </div>
        <div class="sf-product-grid">${featured.map(renderProductCard).join("")}</div>
      </section>

      <section class="sf-section">
        <div class="sf-section-head">
          <div><h2>สินค้าขายดี (Bestsellers)</h2><p>ยอดนิยมจากนักปั่นทั่วประเทศ</p></div>
          <button class="btn btn-ghost btn-sm" data-action="sort-catalog" data-sort="popular">ดูทั้งหมด →</button>
        </div>
        <div class="sf-product-grid">${bestsellers.map(renderProductCard).join("")}</div>
      </section>

      <section class="sf-section">
        <div class="sf-section-head">
          <div><h2>สินค้าเข้าใหม่ (New Arrivals)</h2><p>อัปเดตล็อตล่าสุดตรงจากสต็อกหน้าร้าน</p></div>
          <button class="btn btn-ghost btn-sm" data-action="sort-catalog" data-sort="newest">ดูทั้งหมด →</button>
        </div>
        <div class="sf-product-grid">${newest.map(renderProductCard).join("")}</div>
      </section>
    `;
  }

  function renderCatalog() {
    let list = Store.state.products.filter((p) => p.active);
    if (ui.categoryId !== "all") list = list.filter((p) => p.categoryId === ui.categoryId);
    if (ui.brand !== "all") list = list.filter((p) => p.brand === ui.brand);
    if (ui.search.trim()) {
      const q = ui.search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          (p.barcode && p.barcode.toLowerCase().includes(q))
      );
    }

    if (ui.sort === "price_asc") list.sort((a, b) => a.price - b.price);
    else if (ui.sort === "price_desc") list.sort((a, b) => b.price - a.price);
    else if (ui.sort === "newest") list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    else list.sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0));

    return `
      <div class="sf-catalog-layout">
        <aside class="sf-filter-panel">
          <h3 class="sf-filter-title">ตัวกรองสินค้า</h3>
          <div class="form-group">
            <label class="form-label">หมวดหมู่</label>
            <select class="form-control" id="filter-category">
              <option value="all" ${ui.categoryId === "all" ? "selected" : ""}>ทุกหมวดหมู่</option>
              ${Store.state.categories.map((c) => `<option value="${c.id}" ${ui.categoryId === c.id ? "selected" : ""}>${c.name}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">ยี่ห้อ (Brand)</label>
            <select class="form-control" id="filter-brand">
              <option value="all" ${ui.brand === "all" ? "selected" : ""}>ทุกยี่ห้อ</option>
              ${Store.state.brands.map((b) => `<option value="${b}" ${ui.brand === b ? "selected" : ""}>${b}</option>`).join("")}
            </select>
          </div>
          <button class="btn btn-outline btn-sm" style="width:100%;" data-action="reset-filters">ล้างตัวกรองทั้งหมด</button>
        </aside>

        <div>
          <div class="sf-catalog-toolbar">
            <div>
              <h1 style="margin:0;font-size:1.35rem;">อะไหล่จักรยานทั้งหมด</h1>
              <span style="font-size:0.84rem;color:var(--text-muted);">พบ ${list.length} รายการ ${ui.search ? `สำหรับคำค้นหา "${ui.search}"` : ""}</span>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <label style="font-size:0.84rem;color:var(--text-secondary);">เรียงตาม:</label>
              <select class="form-control" id="catalog-sort" style="width:auto;">
                <option value="popular" ${ui.sort === "popular" ? "selected" : ""}>ความนิยม</option>
                <option value="newest" ${ui.sort === "newest" ? "selected" : ""}>สินค้าใหม่ล่าสุด</option>
                <option value="price_asc" ${ui.sort === "price_asc" ? "selected" : ""}>ราคา: ต่ำ → สูง</option>
                <option value="price_desc" ${ui.sort === "price_desc" ? "selected" : ""}>ราคา: สูง → ต่ำ</option>
              </select>
            </div>
          </div>

          ${list.length === 0 ? `
            <div class="sf-card" style="text-align:center;padding:48px;">
              <p style="font-size:1.05rem;font-weight:600;margin-bottom:8px;">ไม่พบสินค้าที่ตรงกับเงื่อนไข</p>
              <button class="btn btn-primary btn-sm" data-action="reset-filters">ดูสินค้าทั้งหมด</button>
            </div>
          ` : `<div class="sf-product-grid">${list.map(renderProductCard).join("")}</div>`}
        </div>
      </div>
    `;
  }

  function renderProductDetail() {
    const p = Store.getProductById(ui.productId);
    if (!p) return `<div class="sf-card">ไม่พบสินค้า <button class="btn btn-link" data-nav="catalog">กลับหน้ารายการสินค้า</button></div>`;
    const outOfStock = p.stock <= 0;
    const specsEntries = Object.entries(p.specs || {});

    return `
      <div style="margin-bottom:14px;">
        <button class="btn btn-ghost btn-sm" data-nav="catalog">← กลับไปหน้ารายการสินค้า</button>
      </div>
      <div class="sf-pdp-grid">
        <div class="sf-pdp-media">
          ${renderProductVisual(p, "min-height:360px;border-radius:var(--radius-lg);")}
        </div>
        <div>
          <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;">
            <span class="badge badge-neutral">${p.brand}</span>
            <span class="badge badge-info">${Store.getCategoryName(p.categoryId)}</span>
            ${outOfStock ? `<span class="badge badge-danger">สินค้าหมด</span>` : `<span class="badge badge-success">พร้อมส่ง ${p.stock} ชิ้น</span>`}
          </div>
          <h1 style="margin:0 0 8px;font-size:1.55rem;line-height:1.28;">${p.name}</h1>
          <div style="font-size:0.84rem;color:var(--text-muted);margin-bottom:16px;display:flex;gap:16px;flex-wrap:wrap;">
            <span>SKU: <strong class="mono" style="color:var(--text-primary);">${p.sku}</strong></span>
            <span>Barcode: <strong class="mono">${p.barcode || "ไม่มีบาร์โค้ด (สินค้าเดิม)"}</strong></span>
          </div>

          <div style="display:flex;align-items:baseline;gap:12px;margin-bottom:18px;">
            <span style="font-size:1.85rem;font-weight:800;color:var(--accent);">${Store.formatTHB(p.price)}</span>
            ${p.compareAtPrice > p.price ? `<span style="font-size:1rem;color:var(--text-muted);text-decoration:line-through;">${Store.formatTHB(p.compareAtPrice)}</span>` : ""}
          </div>

          <p style="color:var(--text-secondary);margin-bottom:20px;">${p.description}</p>

          <div style="background:var(--accent-soft);border:1px solid var(--accent-border);border-radius:var(--radius-md);padding:12px 14px;font-size:0.86rem;margin-bottom:20px;">
            <strong>รับสินค้าที่หน้าร้านลดเพิ่ม 5%:</strong> เหลือเพียง <strong>${Store.formatTHB(Math.round(p.price * 0.95))}</strong> พร้อมให้ช่างตรวจเช็กความเข้ากันได้ฟรี
          </div>

          <div style="display:flex;gap:12px;align-items:center;margin-bottom:24px;">
            <input type="number" id="pdp-qty" class="form-control" value="1" min="1" max="${Math.max(1, p.stock)}" style="width:84px;" ${outOfStock ? "disabled" : ""} />
            <button class="btn btn-primary btn-lg" style="flex:1;" data-action="pdp-add-cart" data-id="${p.id}" ${outOfStock ? "disabled" : ""}>
              ${outOfStock ? "สินค้าหมดชั่วคราว" : "เพิ่มลงตะกร้าสินค้า"}
            </button>
          </div>

          <h3 style="font-size:0.96rem;margin:0 0 8px;">คุณสมบัติทางเทคนิค (Specifications)</h3>
          <table class="sf-spec-table">
            <tbody>
              ${specsEntries.length ? specsEntries.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join("") : `<tr><th>รหัสสินค้า</th><td>${p.sku}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderCart() {
    const totals = Store.calculateCartTotals({
      deliveryMethod: ui.checkout.deliveryMethod,
      couponCode: ui.checkout.couponCode
    });

    if (totals.lines.length === 0) {
      return `
        <div class="sf-card" style="text-align:center;padding:56px 24px;">
          <h1 style="margin:0 0 8px;">ตะกร้าสินค้าของคุณยังว่างอยู่</h1>
          <p style="color:var(--text-muted);margin-bottom:20px;">เลือกชมอะไหล่จักรยานแท้พร้อมส่งจากสต็อกหน้าร้านได้เลย</p>
          <button class="btn btn-primary" data-nav="catalog">เลือกซื้อสินค้า</button>
        </div>
      `;
    }

    return `
      <h1 style="margin:0 0 20px;font-size:1.5rem;">ตะกร้าสินค้า (${totals.lines.reduce((s, l) => s + l.qty, 0)} ชิ้น)</h1>
      <div class="sf-two-col">
        <div class="sf-card">
          ${totals.lines.map(({ product: p, qty, lineTotal }) => `
            <div class="sf-cart-item">
              <div style="width:72px;height:72px;border-radius:var(--radius-sm);overflow:hidden;">
                ${renderProductVisual(p, "height:72px;padding:0;", true)}
              </div>
              <div>
                <div style="font-weight:600;cursor:pointer;" data-action="view-product" data-id="${p.id}">${p.name}</div>
                <div class="mono" style="font-size:0.78rem;color:var(--text-muted);">${p.sku} · ${Store.formatTHB(p.price)} / ชิ้น</div>
                <div style="margin-top:8px;display:flex;align-items:center;gap:12px;">
                  <div class="sf-qty-control">
                    <button data-action="cart-dec" data-id="${p.id}">−</button>
                    <span>${qty}</span>
                    <button data-action="cart-inc" data-id="${p.id}">+</button>
                  </div>
                  <button class="btn btn-ghost btn-sm" style="color:var(--danger);" data-action="cart-remove" data-id="${p.id}">ลบ</button>
                </div>
              </div>
              <div style="font-weight:700;font-size:1.02rem;">${Store.formatTHB(lineTotal)}</div>
            </div>
          `).join("")}
        </div>

        <div class="sf-card">
          <h3 style="margin:0 0 14px;">สรุปยอดสั่งซื้อ</h3>
          <div class="form-group">
            <label class="form-label">โค้ดส่วนลด (ลองใช้ BIKE500 หรือ PICKUP10)</label>
            <div style="display:flex;gap:8px;">
              <input type="text" id="cart-coupon-input" class="form-control mono" placeholder="กรอกโค้ดส่วนลด" value="${ui.checkout.couponCode}" />
              <button class="btn btn-outline btn-sm" data-action="apply-coupon">ใช้โค้ด</button>
            </div>
            ${totals.couponError ? `<span style="font-size:0.8rem;color:var(--danger);">${totals.couponError}</span>` : ""}
            ${totals.appliedPromo ? `<span style="font-size:0.8rem;color:var(--success);">✓ ใช้โค้ด ${totals.appliedPromo.code} สำเร็จ</span>` : ""}
          </div>

          <div class="sf-summary-row"><span>ยอดรวมสินค้า</span><span>${Store.formatTHB(totals.subtotal)}</span></div>
          ${totals.couponDiscount > 0 ? `<div class="sf-summary-row" style="color:var(--success);"><span>ส่วนลดคูปอง</span><span>-${Store.formatTHB(totals.couponDiscount)}</span></div>` : ""}
          <div class="sf-summary-row"><span>ค่าจัดส่งโดยประมาณ</span><span>${totals.shippingFee === 0 ? "ฟรี" : Store.formatTHB(totals.shippingFee)}</span></div>
          <div class="sf-summary-row total"><span>ยอดสุทธิ</span><span>${Store.formatTHB(totals.total)}</span></div>

          <button class="btn btn-primary btn-lg" style="width:100%;margin-top:16px;" data-nav="checkout">ดำเนินการชำระเงิน →</button>
        </div>
      </div>
    `;
  }

  function renderCheckout() {
    const customer = Store.getCurrentCustomer();
    const totals = Store.calculateCartTotals({
      deliveryMethod: ui.checkout.deliveryMethod,
      couponCode: ui.checkout.couponCode,
      redeemPoints: ui.checkout.redeemPoints
    });

    if (totals.lines.length === 0) {
      return `<div class="sf-card">ไม่มีสินค้าในตะกร้า <button class="btn btn-primary btn-sm" data-nav="catalog">เลือกซื้อสินค้า</button></div>`;
    }

    const nameVal = ui.checkout.customerName || customer?.name || "";
    const phoneVal = ui.checkout.customerPhone || customer?.phone || "";
    const emailVal = ui.checkout.customerEmail || customer?.email || "";
    const addrVal = ui.checkout.shippingAddress || customer?.address || "";

    return `
      <div style="margin-bottom:12px;">
        <button type="button" class="btn btn-ghost btn-sm" data-nav="cart">← กลับไปตะกร้าสินค้า</button>
      </div>
      <h1 style="margin:0 0 20px;font-size:1.5rem;">ชำระเงินและยืนยันคำสั่งซื้อ</h1>
      <form id="checkout-form" class="sf-two-col">
        <div style="display:flex;flex-direction:column;gap:18px;">
          <div class="sf-card">
            <h3 style="margin:0 0 14px;">1. ข้อมูลผู้สั่งซื้อ</h3>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
              <div class="form-group">
                <label class="form-label">ชื่อ-นามสกุล *</label>
                <input required name="customerName" class="form-control" value="${nameVal}" placeholder="ระบุชื่อผู้รับ" />
              </div>
              <div class="form-group">
                <label class="form-label">เบอร์โทรศัพท์ *</label>
                <input required name="customerPhone" class="form-control" value="${phoneVal}" placeholder="08x-xxx-xxxx" />
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">อีเมล</label>
              <input type="email" name="customerEmail" class="form-control" value="${emailVal}" placeholder="email@example.com" />
            </div>
          </div>

          <div class="sf-card">
            <h3 style="margin:0 0 14px;">2. วิธีการรับสินค้า</h3>
            <label class="sf-radio-card ${ui.checkout.deliveryMethod === "shipping" ? "selected" : ""}">
              <input type="radio" name="deliveryMethod" value="shipping" ${ui.checkout.deliveryMethod === "shipping" ? "checked" : ""} />
              <div>
                <strong>จัดส่งพัสดุถึงบ้าน (Kerry / Flash Express)</strong>
                <div style="font-size:0.82rem;color:var(--text-muted);">ค่าส่ง ${Store.formatTHB(Store.state.shopInfo.shippingFee)} (ส่งฟรีเมื่อซื้อครบ ${Store.formatTHB(Store.state.shopInfo.freeShippingThreshold)})</div>
              </div>
            </label>
            <label class="sf-radio-card ${ui.checkout.deliveryMethod === "pickup" ? "selected" : ""}">
              <input type="radio" name="deliveryMethod" value="pickup" ${ui.checkout.deliveryMethod === "pickup" ? "checked" : ""} />
              <div>
                <strong>รับสินค้าที่หน้าร้าน (พระราม 9) <span class="badge badge-accent">ลดเพิ่ม 5% ทันที</span></strong>
                <div style="font-size:0.82rem;color:var(--text-muted);">${Store.state.shopInfo.address} · ไม่มีค่าจัดส่ง</div>
              </div>
            </label>

            ${ui.checkout.deliveryMethod === "shipping" ? `
              <div class="form-group" style="margin-top:12px;">
                <label class="form-label">ที่อยู่จัดส่ง *</label>
                <textarea required name="shippingAddress" class="form-control" placeholder="บ้านเลขที่ ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด รหัสไปรษณีย์">${addrVal}</textarea>
              </div>
            ` : ""}
          </div>

          <div class="sf-card">
            <h3 style="margin:0 0 14px;">3. วิธีชำระเงิน</h3>
            <select name="paymentMethod" class="form-control" id="checkout-payment">
              <option value="promptpay" ${ui.checkout.paymentMethod === "promptpay" ? "selected" : ""}>PromptPay QR Code (พร้อมเพย์)</option>
              <option value="credit_card" ${ui.checkout.paymentMethod === "credit_card" ? "selected" : ""}>บัตรเครดิต / เดบิต (ตัดยอดทันที)</option>
              <option value="bank_transfer" ${ui.checkout.paymentMethod === "bank_transfer" ? "selected" : ""}>โอนเงินผ่านบัญชีธนาคาร</option>
              ${ui.checkout.deliveryMethod === "pickup" ? `<option value="pay_at_store" ${ui.checkout.paymentMethod === "pay_at_store" ? "selected" : ""}>ชำระเงินที่หน้าร้านเมื่อมารับสินค้า</option>` : ""}
            </select>
          </div>
        </div>

        <div class="sf-card" style="position:sticky;top:92px;">
          <h3 style="margin:0 0 14px;">สรุปรายการสั่งซื้อ</h3>
          <div style="max-height:200px;overflow-y:auto;margin-bottom:14px;border-bottom:1px solid var(--border);padding-bottom:10px;">
            ${totals.lines.map((l) => `
              <div style="display:flex;justify-content:space-between;font-size:0.86rem;padding:4px 0;">
                <span>${l.product.name} × ${l.qty}</span>
                <strong>${Store.formatTHB(l.lineTotal)}</strong>
              </div>
            `).join("")}
          </div>

          <div class="form-group">
            <label class="form-label">โค้ดส่วนลด (เช่น BIKE500 / PICKUP10)</label>
            <div style="display:flex;gap:8px;">
              <input type="text" id="checkout-coupon-input" class="form-control mono" placeholder="กรอกโค้ดส่วนลด" value="${ui.checkout.couponCode}" />
              <button type="button" class="btn btn-outline btn-sm" data-action="apply-checkout-coupon">ใช้โค้ด</button>
            </div>
            ${totals.couponError ? `<span style="font-size:0.8rem;color:var(--danger);">${totals.couponError}</span>` : ""}
            ${totals.appliedPromo ? `<span style="font-size:0.8rem;color:var(--success);">✓ ใช้โค้ด ${totals.appliedPromo.code} สำเร็จ</span>` : ""}
          </div>

          ${customer && customer.points > 0 ? `
            <div class="form-group" style="background:var(--bg-page);padding:10px 12px;border-radius:var(--radius-sm);">
              <label class="form-label">ใช้คะแนนสะสม (คุณมี ${customer.points} คะแนน = ${Store.formatTHB(customer.points)})</label>
              <input type="number" id="checkout-points" class="form-control" min="0" max="${customer.points}" value="${ui.checkout.redeemPoints}" />
            </div>
          ` : ""}

          <div class="sf-summary-row"><span>ยอดรวมสินค้า</span><span>${Store.formatTHB(totals.subtotal)}</span></div>
          ${totals.pickupDiscount > 0 ? `<div class="sf-summary-row" style="color:var(--success);"><span>ส่วนลดรับสินค้าที่ร้าน (5%)</span><span>-${Store.formatTHB(totals.pickupDiscount)}</span></div>` : ""}
          ${totals.couponDiscount > 0 ? `<div class="sf-summary-row" style="color:var(--success);"><span>ส่วนลดคูปอง (${totals.appliedPromo.code})</span><span>-${Store.formatTHB(totals.couponDiscount)}</span></div>` : ""}
          ${totals.pointsDiscount > 0 ? `<div class="sf-summary-row" style="color:var(--success);"><span>ส่วนลดคะแนนสะสม</span><span>-${Store.formatTHB(totals.pointsDiscount)}</span></div>` : ""}
          <div class="sf-summary-row"><span>ค่าจัดส่ง</span><span>${totals.shippingFee === 0 ? "ฟรี" : Store.formatTHB(totals.shippingFee)}</span></div>
          <div class="sf-summary-row total"><span>ยอดชำระสุทธิ</span><span style="color:var(--accent);">${Store.formatTHB(totals.total)}</span></div>
          <div style="font-size:0.8rem;color:var(--text-muted);text-align:right;margin-bottom:14px;">จะได้รับคะแนนสะสม +${totals.pointsToEarn} คะแนน</div>

          <button type="submit" class="btn btn-primary btn-lg" style="width:100%;">ยืนยันคำสั่งซื้อ</button>
        </div>
      </form>
    `;
  }

  function renderOrderConfirm() {
    const o = ui.lastOrder;
    if (!o) return `<div class="sf-card">ไม่พบข้อมูลคำสั่งซื้อ <button class="btn btn-primary btn-sm" data-nav="home">กลับหน้าแรก</button></div>`;
    return `
      <div class="sf-card" style="max-width:680px;margin:16px auto;text-align:center;padding:36px 28px;">
        <span class="badge badge-success" style="font-size:0.86rem;padding:5px 14px;">✓ สั่งซื้อสำเร็จแล้ว</span>
        <h1 style="margin:14px 0 6px;font-size:1.6rem;">ขอบคุณคุณ ${o.customerName}</h1>
        <p style="color:var(--text-muted);margin:0 0 22px;">เลขที่คำสั่งซื้อ: <strong class="mono" style="color:var(--text-primary);">${o.id}</strong> · ยอดชำระสุทธิ <strong style="color:var(--accent);">${Store.formatTHB(o.total)}</strong></p>
        <div style="text-align:left;background:var(--bg-page);border-radius:var(--radius-md);padding:16px;margin-bottom:22px;font-size:0.88rem;">
          <div><strong>วิธีรับสินค้า:</strong> ${o.deliveryMethod === "pickup" ? "รับสินค้าที่หน้าร้าน (พระราม 9)" : `จัดส่งพัสดุไปที่ ${o.shippingAddress}`}</div>
          <div style="margin-top:6px;"><strong>วิธีชำระเงิน:</strong> ${o.paymentMethod} (${o.paymentStatus === "paid" ? "ชำระแล้ว" : "รอตรวจสอบยอด"})</div>
          <div style="margin-top:10px;border-top:1px solid var(--border);padding-top:10px;">
            ${o.items.map((i) => `<div style="display:flex;justify-content:space-between;padding:3px 0;"><span>${i.name} × ${i.qty}</span><strong>${Store.formatTHB(i.price * i.qty)}</strong></div>`).join("")}
          </div>
        </div>
        <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
          <button class="btn btn-primary" data-nav="catalog">เลือกซื้อสินค้าเพิ่มเติม</button>
          <button class="btn btn-outline" data-nav="account">ดูประวัติการสั่งซื้อ</button>
        </div>
      </div>
    `;
  }

  function renderAccount() {
    const customer = Store.getCurrentCustomer();
    if (!customer) {
      return `
        <div class="sf-card" style="max-width:460px;margin:24px auto;">
          <div style="display:flex;gap:8px;margin-bottom:18px;">
            <button class="btn ${ui.authMode === "login" ? "btn-dark" : "btn-outline"} btn-sm" style="flex:1;" data-action="auth-mode" data-mode="login">เข้าสู่ระบบ</button>
            <button class="btn ${ui.authMode === "register" ? "btn-dark" : "btn-outline"} btn-sm" style="flex:1;" data-action="auth-mode" data-mode="register">สมัครสมาชิกใหม่</button>
          </div>
          ${ui.authMode === "login" ? `
            <form id="login-form">
              <div class="form-group">
                <label class="form-label">อีเมลสมาชิก (ทดลองใช้: thanawat@example.com)</label>
                <input required type="email" name="email" class="form-control" value="thanawat@example.com" />
              </div>
              <button type="submit" class="btn btn-primary" style="width:100%;">เข้าสู่ระบบ</button>
            </form>
          ` : `
            <form id="register-form">
              <div class="form-group"><label class="form-label">ชื่อ-นามสกุล *</label><input required name="name" class="form-control" /></div>
              <div class="form-group"><label class="form-label">อีเมล *</label><input required type="email" name="email" class="form-control" /></div>
              <div class="form-group"><label class="form-label">เบอร์โทรศัพท์ *</label><input required name="phone" class="form-control" /></div>
              <div class="form-group"><label class="form-label">ที่อยู่จัดส่ง</label><textarea name="address" class="form-control"></textarea></div>
              <button type="submit" class="btn btn-primary" style="width:100%;">สมัครสมาชิก (รับฟรี 100 คะแนน)</button>
            </form>
          `}
        </div>
      `;
    }

    const myOrders = Store.state.orders.filter((o) => o.customerId === customer.id);
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;flex-wrap:wrap;gap:12px;">
        <div>
          <h1 style="margin:0;font-size:1.5rem;">บัญชีของฉัน — ${customer.name}</h1>
          <span class="badge badge-accent">ระดับสมาชิก: ${customer.tier}</span>
          <span class="badge badge-success">คะแนนสะสม: ${customer.points} คะแนน</span>
        </div>
        <button class="btn btn-outline btn-sm" data-action="logout">ออกจากระบบ</button>
      </div>

      <div style="display:flex;gap:8px;margin-bottom:18px;">
        <button class="btn ${ui.accountTab === "orders" ? "btn-dark" : "btn-outline"} btn-sm" data-action="acct-tab" data-tab="orders">ประวัติการสั่งซื้อ (${myOrders.length})</button>
        <button class="btn ${ui.accountTab === "points" ? "btn-dark" : "btn-outline"} btn-sm" data-action="acct-tab" data-tab="points">ประวัติคะแนนสะสม</button>
        <button class="btn ${ui.accountTab === "profile" ? "btn-dark" : "btn-outline"} btn-sm" data-action="acct-tab" data-tab="profile">ข้อมูลส่วนตัว</button>
      </div>

      <div class="sf-card">
        ${ui.accountTab === "orders" ? (
          myOrders.length === 0 ? `<p>ยังไม่มีประวัติการสั่งซื้อ</p>` : myOrders.map((o) => `
            <div style="padding:14px 0;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;">
              <div>
                <strong class="mono">${o.id}</strong>
                <span class="badge badge-info" style="margin-left:8px;">${o.status}</span>
                <span class="badge ${o.paymentStatus === "paid" ? "badge-success" : "badge-warning"}">${o.paymentStatus === "paid" ? "ชำระแล้ว" : "รอชำระ"}</span>
                <div style="font-size:0.84rem;color:var(--text-muted);margin-top:4px;">
                  ${o.items.map((i) => `${i.name} ×${i.qty}`).join(", ")}
                </div>
                ${o.trackingNumber ? `<div style="font-size:0.8rem;">เลขพัสดุ: <strong class="mono">${o.trackingNumber}</strong></div>` : ""}
              </div>
              <div style="text-align:right;">
                <strong style="font-size:1.05rem;">${Store.formatTHB(o.total)}</strong>
                <div style="font-size:0.78rem;color:var(--text-muted);">${o.deliveryMethod === "pickup" ? "รับที่หน้าร้าน" : "จัดส่งพัสดุ"}</div>
              </div>
            </div>
          `).join("")
        ) : ui.accountTab === "points" ? `
          <h3 style="margin-top:0;">คะแนนคงเหลือ: ${customer.points} คะแนน</h3>
          ${customer.pointHistory.map((ph) => `
            <div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--border);font-size:0.9rem;">
              <div><div>${ph.note}</div><small style="color:var(--text-muted);">${new Date(ph.date).toLocaleDateString("th-TH")}</small></div>
              <strong style="color:${ph.points >= 0 ? "var(--success)" : "var(--danger)"};">${ph.points >= 0 ? "+" : ""}${ph.points}</strong>
            </div>
          `).join("")}
        ` : `
          <form id="profile-form" style="max-width:520px;">
            <div class="form-group"><label class="form-label">ชื่อ-นามสกุล</label><input name="name" class="form-control" value="${customer.name}" /></div>
            <div class="form-group"><label class="form-label">เบอร์โทรศัพท์</label><input name="phone" class="form-control" value="${customer.phone}" /></div>
            <div class="form-group"><label class="form-label">ที่อยู่จัดส่งเริ่มต้น</label><textarea name="address" class="form-control">${customer.address}</textarea></div>
            <button type="submit" class="btn btn-primary">บันทึกข้อมูล</button>
          </form>
        `}
      </div>
    `;
  }

  function renderBlog() {
    const articles = Store.state.articles.filter((a) => a.published);
    if (ui.activeArticleId) {
      const art = articles.find((a) => a.id === ui.activeArticleId);
      if (art) {
        return `
          <button class="btn btn-ghost btn-sm" data-action="close-article" style="margin-bottom:14px;">← กลับไปหน้าบทความ</button>
          <article class="sf-card" style="max-width:820px;">
            <span class="badge badge-accent">${art.category}</span>
            <h1 style="margin:10px 0 6px;">${art.title}</h1>
            <div style="font-size:0.82rem;color:var(--text-muted);margin-bottom:20px;">เผยแพร่เมื่อ ${art.date} · Slug: <span class="mono">/blog/${art.slug}</span></div>
            <div style="white-space:pre-line;line-height:1.8;color:var(--text-secondary);">${art.content}</div>
          </article>
        `;
      }
    }
    return `
      <h1 style="margin:0 0 18px;font-size:1.5rem;">บทความ & คู่มือช่างจักรยาน</h1>
      <div class="sf-product-grid" style="grid-template-columns:repeat(auto-fill,minmax(320px,1fr));">
        ${articles.map((a) => `
          <article class="sf-card" style="display:flex;flex-direction:column;gap:10px;">
            <span class="badge badge-neutral" style="align-self:flex-start;">${a.category} · ${a.date}</span>
            <h3 style="margin:0;">${a.title}</h3>
            <p style="margin:0;font-size:0.88rem;color:var(--text-secondary);flex:1;">${a.excerpt}</p>
            <button class="btn btn-outline btn-sm" style="align-self:flex-start;" data-action="read-article" data-id="${a.id}">อ่านบทความ →</button>
          </article>
        `).join("")}
      </div>
    `;
  }

  function renderInfoPage() {
    const s = Store.state.shopInfo;
    const pages = {
      about: {
        title: `เกี่ยวกับเรา — ${s.name}`,
        body: `<p>${s.tagline} เราเปิดให้บริการหน้าร้านจริงพร้อมสต็อกอะไหล่แท้จากตัวแทนจำหน่ายอย่างเป็นทางการในประเทศไทย เพื่อให้นักปั่นสามารถเลือกซื้ออะไหล่ได้สะดวกทั้งทางออนไลน์และหน้าร้านโดยไม่ต้องพึ่งพา Marketplace</p><p><strong>จุดเด่นของเรา:</strong> สต็อกจริงตรงกับหน้าร้าน 100% · รับสินค้าที่ร้านลดเพิ่ม 5% · ช่างผู้เชี่ยวชาญให้คำปรึกษาเรื่องความเข้ากันได้ของอะไหล่</p>`
      },
      contact: {
        title: "ติดต่อเรา & ที่ตั้งหน้าร้าน",
        body: `<p><strong>ที่อยู่หน้าร้าน:</strong> ${s.address}</p><p><strong>เวลาทำการ:</strong> ${s.hours}</p><p><strong>โทรศัพท์:</strong> ${s.phone} · <strong>Line OA:</strong> ${s.lineId} · <strong>Email:</strong> ${s.email}</p>`
      },
      shipping: {
        title: "นโยบายการจัดส่งสินค้า (Shipping Policy)",
        body: `<p>จัดส่งสินค้าทุกวันทำการ (ตัดรอบ 14:00 น.) ผ่าน Kerry Express / Flash Express ค่าจัดส่งเหมาจ่าย ${Store.formatTHB(s.shippingFee)} และ <strong>ส่งฟรีเมื่อสั่งซื้อครบ ${Store.formatTHB(s.freeShippingThreshold)}</strong> หรือเลือกรับสินค้าที่หน้าร้านฟรีพร้อมส่วนลดเพิ่ม 5%</p>`
      },
      return: {
        title: "นโยบายการคืนสินค้าและรับประกัน (Return Policy)",
        body: `<p>สามารถเปลี่ยนหรือคืนสินค้าได้ภายใน 7 วันนับจากวันที่ได้รับสินค้า โดยสินค้าต้องอยู่ในสภาพสมบูรณ์ ไม่ผ่านการติดตั้ง และมีกล่อง/อุปกรณ์ครบถ้วน สำหรับสินค้าที่ชำรุดจากการผลิต สามารถเคลมประกันศูนย์ไทยผ่านหน้าร้านได้ทันที</p>`
      },
      privacy: {
        title: "นโยบายความเป็นส่วนตัว (Privacy Policy)",
        body: `<p>ข้อมูลส่วนบุคคลของลูกค้า (ชื่อ ที่อยู่ เบอร์โทร และประวัติการสั่งซื้อ) จะถูกจัดเก็บอย่างปลอดภัยเพื่อใช้ในการจัดส่งสินค้า สะสมคะแนนสมาชิก และบริการหลังการขายเท่านั้น ไม่มีการเปิดเผยให้บุคคลภายนอก</p>`
      }
    };
    const p = pages[ui.infoPage] || pages.about;
    return `
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:18px;">
        ${Object.keys(pages).map((k) => `
          <button class="btn ${ui.infoPage === k ? "btn-dark" : "btn-outline"} btn-sm" data-nav="info" data-info="${k}">${pages[k].title.split(" ")[0]}</button>
        `).join("")}
      </div>
      <div class="sf-card" style="max-width:860px;line-height:1.8;">
        <h1 style="margin-top:0;">${p.title}</h1>
        ${p.body}
      </div>
    `;
  }

  /* =========================================================
     MASTER RENDER
     ========================================================= */
  function render() {
    const root = document.getElementById("storefront-root");
    if (!root) return;

    const cartCount = Store.state.cart.reduce((s, c) => s + c.qty, 0);
    const customer = Store.getCurrentCustomer();

    let pageHtml = "";
    if (ui.route === "home") pageHtml = renderHome();
    else if (ui.route === "catalog") pageHtml = renderCatalog();
    else if (ui.route === "product") pageHtml = renderProductDetail();
    else if (ui.route === "cart") pageHtml = renderCart();
    else if (ui.route === "checkout") pageHtml = renderCheckout();
    else if (ui.route === "order_confirm") pageHtml = renderOrderConfirm();
    else if (ui.route === "account") pageHtml = renderAccount();
    else if (ui.route === "blog") pageHtml = renderBlog();
    else if (ui.route === "info") pageHtml = renderInfoPage();

    root.innerHTML = `
      <div class="sf-topbar">
        <div class="sf-topbar-inner">
          <div>📞 ${Store.state.shopInfo.phone} · <span class="sf-topbar-highlight">รับสินค้าที่หน้าร้านลดเพิ่ม 5%</span> · ส่งฟรีเมื่อครบ ${Store.formatTHB(Store.state.shopInfo.freeShippingThreshold)}</div>
          <a href="admin.html" class="sf-admin-switch" data-switch-mode="admin">⚙️ เปิด Admin Dashboard</a>
        </div>
      </div>

      <header class="sf-header">
        <div class="sf-header-inner">
          <div class="sf-brand" data-nav="home">
            <div class="sf-brand-mark">VC</div>
            <div>
              <div>${Store.state.shopInfo.name}</div>
              <div style="font-size:0.68rem;font-weight:500;color:var(--text-muted);letter-spacing:0.04em;">BIKE STORE OS · STOREFRONT</div>
            </div>
          </div>

          <form class="sf-search-wrap" id="global-search-form">
            <input type="search" id="global-search-input" class="sf-search-input" placeholder="ค้นหาชื่ออะไหล่, ยี่ห้อ, SKU, Barcode..." value="${ui.search}" />
            <button type="submit" class="sf-search-btn" aria-label="ค้นหา">🔍</button>
          </form>

          <nav class="sf-nav">
            <button class="sf-nav-link ${ui.route === "home" ? "active" : ""}" data-nav="home">หน้าแรก</button>
            <button class="sf-nav-link ${ui.route === "catalog" ? "active" : ""}" data-nav="catalog">สินค้าทั้งหมด</button>
            <button class="sf-nav-link ${ui.route === "blog" ? "active" : ""}" data-nav="blog">บทความ</button>
            <button class="sf-nav-link ${ui.route === "account" ? "active" : ""}" data-nav="account">${customer ? `👤 ${customer.name.split(" ")[0]}` : "เข้าสู่ระบบ"}</button>
            <button class="sf-cart-btn" data-nav="cart">🛒 ตะกร้า <span class="sf-cart-count">${cartCount}</span></button>
          </nav>
        </div>
      </header>

      <main class="sf-main">${pageHtml}</main>

      <footer class="sf-footer">
        <div class="sf-footer-inner">
          <div>
            <h4>${Store.state.shopInfo.name}</h4>
            <p style="font-size:0.84rem;line-height:1.6;">${Store.state.shopInfo.tagline}</p>
            <p style="font-size:0.82rem;">${Store.state.shopInfo.address}</p>
          </div>
          <div>
            <h4>หมวดหมู่ยอดนิยม</h4>
            <ul>
              ${Store.state.categories.slice(0, 5).map((c) => `<li><a href="#" data-action="filter-cat" data-cat="${c.id}">${c.name}</a></li>`).join("")}
            </ul>
          </div>
          <div>
            <h4>ข้อมูลและนโยบาย</h4>
            <ul>
              <li><a href="#" data-nav="info" data-info="about">เกี่ยวกับเรา</a></li>
              <li><a href="#" data-nav="info" data-info="contact">ติดต่อเรา & หน้าร้าน</a></li>
              <li><a href="#" data-nav="info" data-info="shipping">นโยบายการจัดส่ง</a></li>
              <li><a href="#" data-nav="info" data-info="return">นโยบายการคืนสินค้า</a></li>
              <li><a href="#" data-nav="info" data-info="privacy">นโยบายความเป็นส่วนตัว</a></li>
            </ul>
          </div>
          <div>
            <h4>ติดต่อหน้าร้าน</h4>
            <ul>
              <li>โทร: ${Store.state.shopInfo.phone}</li>
              <li>Line OA: ${Store.state.shopInfo.lineId}</li>
              <li>${Store.state.shopInfo.hours}</li>
            </ul>
          </div>
        </div>
        <div class="sf-footer-bottom">
          <span>© 2026 ${Store.state.shopInfo.name} — Powered by BIKE STORE OS</span>
          <span>Prototype Phase (Shared LocalStorage Sync with Admin Dashboard)</span>
        </div>
      </footer>
    `;

    bindEvents();
  }

  function bindEvents() {
    const root = document.getElementById("storefront-root");
    if (!root) return;

    root.querySelectorAll("[data-nav]").forEach((el) => {
      el.onclick = (e) => {
        e.preventDefault();
        navigate(el.dataset.nav, { infoPage: el.dataset.info || ui.infoPage });
      };
    });

    root.querySelectorAll("[data-action='view-product']").forEach((el) => {
      el.onclick = () => navigate("product", { productId: el.dataset.id });
    });

    root.querySelectorAll("[data-action='add-cart']").forEach((el) => {
      el.onclick = () => {
        try {
          Store.addToCart(el.dataset.id, 1);
          window.showToast("เพิ่มสินค้าลงตะกร้าแล้ว", "success");
        } catch (err) {
          window.showToast(err.message, "error");
        }
      };
    });

    root.querySelectorAll("[data-action='pdp-add-cart']").forEach((el) => {
      el.onclick = () => {
        const qty = Number(document.getElementById("pdp-qty")?.value) || 1;
        try {
          Store.addToCart(el.dataset.id, qty);
          window.showToast(`เพิ่มลงตะกร้า ${qty} ชิ้นแล้ว`, "success");
        } catch (err) {
          window.showToast(err.message, "error");
        }
      };
    });

    root.querySelectorAll("[data-action='filter-cat']").forEach((el) => {
      el.onclick = (e) => {
        e.preventDefault();
        navigate("catalog", { categoryId: el.dataset.cat });
      };
    });

    root.querySelectorAll("[data-action='sort-catalog']").forEach((el) => {
      el.onclick = () => navigate("catalog", { sort: el.dataset.sort });
    });

    root.querySelectorAll("[data-action='switch-banner']").forEach((el) => {
      el.onclick = () => {
        ui.bannerIdx = Number(el.dataset.idx);
        render();
      };
    });

    const searchForm = document.getElementById("global-search-form");
    if (searchForm) {
      searchForm.onsubmit = (e) => {
        e.preventDefault();
        ui.search = document.getElementById("global-search-input")?.value || "";
        navigate("catalog");
      };
    }

    const catSel = document.getElementById("filter-category");
    if (catSel) catSel.onchange = () => { ui.categoryId = catSel.value; render(); };

    const brandSel = document.getElementById("filter-brand");
    if (brandSel) brandSel.onchange = () => { ui.brand = brandSel.value; render(); };

    const sortSel = document.getElementById("catalog-sort");
    if (sortSel) sortSel.onchange = () => { ui.sort = sortSel.value; render(); };

    root.querySelectorAll("[data-action='reset-filters']").forEach((el) => {
      el.onclick = () => { ui.categoryId = "all"; ui.brand = "all"; ui.search = ""; ui.sort = "popular"; render(); };
    });

    // Cart controls
    root.querySelectorAll("[data-action='cart-inc']").forEach((el) => {
      el.onclick = () => {
        const item = Store.state.cart.find((c) => c.productId === el.dataset.id);
        try { Store.updateCartQty(el.dataset.id, (item?.qty || 0) + 1); } catch (err) { window.showToast(err.message, "error"); }
      };
    });
    root.querySelectorAll("[data-action='cart-dec']").forEach((el) => {
      el.onclick = () => {
        const item = Store.state.cart.find((c) => c.productId === el.dataset.id);
        Store.updateCartQty(el.dataset.id, (item?.qty || 1) - 1);
      };
    });
    root.querySelectorAll("[data-action='cart-remove']").forEach((el) => {
      el.onclick = () => Store.removeFromCart(el.dataset.id);
    });
    root.querySelectorAll("[data-action='apply-coupon']").forEach((el) => {
      el.onclick = () => {
        ui.checkout.couponCode = document.getElementById("cart-coupon-input")?.value || "";
        render();
      };
    });

    // Checkout form
    const checkoutForm = document.getElementById("checkout-form");
    if (checkoutForm) {
      const saveDraft = () => {
        const fd = new FormData(checkoutForm);
        ui.checkout.customerName = fd.get("customerName") || "";
        ui.checkout.customerPhone = fd.get("customerPhone") || "";
        ui.checkout.customerEmail = fd.get("customerEmail") || "";
        if (fd.has("shippingAddress")) ui.checkout.shippingAddress = fd.get("shippingAddress") || "";
        if (fd.has("paymentMethod")) ui.checkout.paymentMethod = fd.get("paymentMethod") || "promptpay";
      };
      checkoutForm.querySelectorAll("input[name='deliveryMethod']").forEach((radio) => {
        radio.onchange = () => {
          saveDraft();
          ui.checkout.deliveryMethod = radio.value;
          render();
        };
      });
      const coCouponBtn = checkoutForm.querySelector("[data-action='apply-checkout-coupon']");
      if (coCouponBtn) {
        coCouponBtn.onclick = () => {
          saveDraft();
          ui.checkout.couponCode = document.getElementById("checkout-coupon-input")?.value || "";
          render();
        };
      }
      const ptsInput = document.getElementById("checkout-points");
      if (ptsInput) {
        ptsInput.onchange = () => {
          saveDraft();
          ui.checkout.redeemPoints = Number(ptsInput.value) || 0;
          render();
        };
      }
      checkoutForm.onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(checkoutForm);
        try {
          const order = await Store.placeOrderAsync({
            customerName: fd.get("customerName"),
            customerPhone: fd.get("customerPhone"),
            customerEmail: fd.get("customerEmail"),
            deliveryMethod: ui.checkout.deliveryMethod,
            shippingAddress: fd.get("shippingAddress") || "",
            paymentMethod: fd.get("paymentMethod"),
            couponCode: ui.checkout.couponCode,
            redeemPoints: ui.checkout.redeemPoints
          });
          ui.checkout.couponCode = "";
          ui.checkout.redeemPoints = 0;
          ui.lastOrder = order;
          window.showToast(`สั่งซื้อสำเร็จ! เลขที่คำสั่งซื้อ ${order.id}`, "success");
          navigate("order_confirm");
        } catch (err) {
          window.showToast(err.message, "error");
        }
      };
    }

    // Account actions
    root.querySelectorAll("[data-action='auth-mode']").forEach((el) => {
      el.onclick = () => { ui.authMode = el.dataset.mode; render(); };
    });
    root.querySelectorAll("[data-action='acct-tab']").forEach((el) => {
      el.onclick = () => { ui.accountTab = el.dataset.tab; render(); };
    });
    root.querySelectorAll("[data-action='logout']").forEach((el) => {
      el.onclick = () => { Store.logoutCustomer(); window.showToast("ออกจากระบบแล้ว", "info"); };
    });
    const loginForm = document.getElementById("login-form");
    if (loginForm) {
      loginForm.onsubmit = (e) => {
        e.preventDefault();
        try {
          Store.loginCustomer(new FormData(loginForm).get("email"));
          window.showToast("เข้าสู่ระบบสำเร็จ", "success");
        } catch (err) { window.showToast(err.message, "error"); }
      };
    }
    const regForm = document.getElementById("register-form");
    if (regForm) {
      regForm.onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(regForm);
        try {
          await Store.registerCustomerAsync({ name: fd.get("name"), email: fd.get("email"), phone: fd.get("phone"), address: fd.get("address") });
          window.showToast("สมัครสมาชิกสำเร็จ! รับโบนัส 100 คะแนน", "success");
        } catch (err) { window.showToast(err.message, "error"); }
      };
    }
    const profForm = document.getElementById("profile-form");
    if (profForm) {
      profForm.onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(profForm);
        const c = Store.getCurrentCustomer();
        if (c) {
          try {
            await Store.updateCustomerProfileAsync(c.id, { name: fd.get("name"), phone: fd.get("phone"), address: fd.get("address") });
            window.showToast("บันทึกข้อมูลส่วนตัวแล้ว", "success");
          } catch (err) { window.showToast(err.message, "error"); }
        }
      };
    }

    // Blog
    root.querySelectorAll("[data-action='read-article']").forEach((el) => {
      el.onclick = () => { ui.activeArticleId = el.dataset.id; render(); };
    });
    root.querySelectorAll("[data-action='close-article']").forEach((el) => {
      el.onclick = () => { ui.activeArticleId = null; render(); };
    });
  }

  Store.subscribe(render);
  window.StorefrontApp = { render, navigate };
  document.addEventListener("DOMContentLoaded", render);
})();
