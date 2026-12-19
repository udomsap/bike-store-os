/**
 * BIKE STORE OS — Admin Dashboard Controller
 * Covers: Dashboard KPIs & Chart, Product Management, Inventory Management,
 * Order Management, Customer & Membership, Promotion Management,
 * Content & SEO (Sitemap + JSON-LD), and 9-Step Excel Import Center.
 */

(function () {
  const Store = window.BikeStore;

  const ui = {
    tab: "dashboard", // dashboard | products | inventory | orders | customers | promotions | seo | import
    productSearch: "",
    invSearch: "",
    orderFilter: "all",
    mobileSidebarOpen: false,
    modal: null,      // { type: 'product'|'order'|'stock'|'promo'|'article'|'points'|'bind_barcode', data }
    scanState: {
      multiplier: 1,
      refNote: "",
      draft: [] // [{ key, productId, sku, name, unitName, packQty, scanCount, matchedCode }]
    },
    importState: {
      step: 1,        // 1..9
      fileName: "",
      rawRows: [],
      headers: [],
      mapping: { sku: "รหัสสินค้า", name: "ชื่อสินค้า", brand: "ยี่ห้อ", price: "ราคา", stock: "จำนวนสต็อก", barcode: "Barcode" },
      validatedRows: [],
      imageMap: {},   // sku -> dataUrl
      report: null
    },
    adminAuth: {
      checked: false,
      authenticated: true,
      configured: true,
      offline: true,
      showLogin: false,
      error: ""
    }
  };

  function compressImageToDataUrl(file, maxDim = 640, quality = 0.72) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("ไม่สามารถอ่านไฟล์รูปภาพได้"));
      reader.onload = (ev) => {
        const img = new Image();
        img.onerror = () => resolve(ev.target.result);
        img.onload = () => {
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round((img.width || 1) * scale));
          const h = Math.max(1, Math.round((img.height || 1) * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          let out = canvas.toDataURL("image/webp", quality);
          if (!out.startsWith("data:image/webp")) {
            out = canvas.toDataURL("image/jpeg", quality);
          }
          resolve(out);
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function setTab(tab) {
    ui.tab = tab;
    ui.modal = null;
    ui.mobileSidebarOpen = false;
    render();
  }

  /* =========================================================
     1. DASHBOARD
     ========================================================= */
  function renderDashboard() {
    const products = Store.state.products;
    const orders = Store.state.orders;
    const todayStr = new Date().toISOString().slice(0, 10);

    const todaySales = orders
      .filter((o) => o.status !== "cancelled" && o.createdAt.slice(0, 10) === todayStr)
      .reduce((s, o) => s + o.total, 0);
    const monthSales = orders
      .filter((o) => o.status !== "cancelled")
      .reduce((s, o) => s + o.total, 0) + 131100; // include historical mock month baseline

    const lowStock = products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold);
    const outOfStock = products.filter((p) => p.stock <= 0);
    const bestsellers = [...products].sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0)).slice(0, 5);

    const chartData = Store.state.salesHistory7Days;
    const maxVal = Math.max(...chartData.map((d) => d.amount), 1);

    return `
      <div class="adm-kpi-grid">
        <div class="adm-kpi-card">
          <div class="adm-kpi-label">ยอดขายวันนี้</div>
          <div class="adm-kpi-value" style="color:var(--accent);">${Store.formatTHB(todaySales || 54900)}</div>
          <div class="adm-kpi-sub">อัปเดตเรียลไทม์จากหน้าบ้าน</div>
        </div>
        <div class="adm-kpi-card">
          <div class="adm-kpi-label">ยอดขายเดือนนี้</div>
          <div class="adm-kpi-value">${Store.formatTHB(monthSales)}</div>
          <div class="adm-kpi-sub">รวม ${orders.length} คำสั่งซื้อในระบบ</div>
        </div>
        <div class="adm-kpi-card">
          <div class="adm-kpi-label">สินค้าทั้งหมด</div>
          <div class="adm-kpi-value">${products.length} <span style="font-size:0.9rem;font-weight:500;">SKU</span></div>
          <div class="adm-kpi-sub">เปิดขาย ${products.filter((p) => p.active).length} รายการ</div>
        </div>
        <div class="adm-kpi-card">
          <div class="adm-kpi-label">สินค้าใกล้หมด / หมดสต็อก</div>
          <div class="adm-kpi-value"><span style="color:var(--warning);">${lowStock.length}</span> / <span style="color:var(--danger);">${outOfStock.length}</span></div>
          <div class="adm-kpi-sub">ต้องเร่งเติมสต็อก</div>
        </div>
      </div>

      <div class="adm-grid-2">
        <div class="adm-card">
          <div class="adm-card-head">
            <h2>กราฟยอดขาย 7 วันล่าสุด</h2>
            <span class="badge badge-neutral">บาท (THB)</span>
          </div>
          <div class="adm-chart">
            ${chartData.map((d) => {
              const pct = Math.max(12, Math.round((d.amount / maxVal) * 100));
              return `
                <div class="adm-chart-col">
                  <span class="adm-chart-val">${(d.amount / 1000).toFixed(1)}k</span>
                  <div class="adm-chart-bar" style="height:${pct}%;" title="${Store.formatTHB(d.amount)}"></div>
                  <span class="adm-chart-label">${d.label}</span>
                </div>
              `;
            }).join("")}
          </div>
        </div>

        <div class="adm-card">
          <div class="adm-card-head">
            <h2>สินค้าขายดี (Top 5)</h2>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px;">
            ${bestsellers.map((p, idx) => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:8px;border-bottom:1px solid var(--border);font-size:0.86rem;">
                <div>
                  <strong>${idx + 1}. ${p.name.slice(0, 32)}${p.name.length > 32 ? "…" : ""}</strong>
                  <div class="mono" style="font-size:0.75rem;color:var(--text-muted);">${p.sku} · คงเหลือ ${p.stock}</div>
                </div>
                <span class="badge badge-success">${p.soldCount || 0} ชิ้น</span>
              </div>
            `).join("")}
          </div>
        </div>
      </div>

      <div class="adm-card">
        <div class="adm-card-head">
          <h2>แจ้งเตือนสต็อก (ใกล้หมด / หมดสต็อก)</h2>
          <button class="btn btn-outline btn-sm" data-tab="inventory">จัดการสต็อก →</button>
        </div>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>SKU</th><th>ชื่อสินค้า</th><th>คงเหลือ</th><th>สถานะ</th><th>ดำเนินการ</th></tr></thead>
            <tbody>
              ${[...outOfStock, ...lowStock].map((p) => `
                <tr>
                  <td class="mono">${p.sku}</td>
                  <td>${p.name}</td>
                  <td><strong>${p.stock}</strong></td>
                  <td>${p.stock <= 0 ? `<span class="badge badge-danger">หมดสต็อก</span>` : `<span class="badge badge-warning">ใกล้หมด (≤${p.lowStockThreshold})</span>`}</td>
                  <td><button class="btn btn-primary btn-sm" data-open-stock="${p.id}">+ รับสินค้าเข้า</button></td>
                </tr>
              `).join("") || `<tr><td colspan="5">สต็อกสินค้าทุกรายการอยู่ในเกณฑ์ปกติ</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /* =========================================================
     2. PRODUCT MANAGEMENT
     ========================================================= */
  function renderProducts() {
    const q = ui.productSearch.trim().toLowerCase();
    const list = Store.state.products.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q))
    );

    return `
      <div class="adm-card">
        <div class="adm-card-head">
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
            <input type="search" id="adm-prod-search" class="form-control" style="width:280px;" placeholder="ค้นหาชื่อ, SKU, ยี่ห้อ, Barcode..." value="${ui.productSearch}" />
            <span style="font-size:0.84rem;color:var(--text-muted);">ทั้งหมด ${list.length} รายการ</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-outline btn-sm" data-action="quick-add-cat">+ หมวดหมู่</button>
            <button class="btn btn-outline btn-sm" data-action="quick-add-brand">+ ยี่ห้อ</button>
            <button class="btn btn-primary btn-sm" data-open-product="new">+ เพิ่มสินค้าใหม่</button>
          </div>
        </div>

        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead>
              <tr><th>SKU / Barcode</th><th>สินค้า</th><th>หมวดหมู่ / ยี่ห้อ</th><th>ราคา</th><th>สต็อก</th><th>สถานะขาย</th><th>จัดการ</th></tr>
            </thead>
            <tbody>
              ${list.map((p) => `
                <tr>
                  <td>
                    <div class="mono" style="font-weight:600;">${p.sku}</div>
                    <div class="mono" style="font-size:0.74rem;color:var(--text-muted);">${p.barcode || "ไม่มีบาร์โค้ด"}</div>
                  </td>
                  <td>
                    <strong>${p.name}</strong>
                  </td>
                  <td>
                    <div>${p.brand}</div>
                    <small style="color:var(--text-muted);">${Store.getCategoryName(p.categoryId)}</small>
                  </td>
                  <td><strong>${Store.formatTHB(p.price)}</strong></td>
                  <td>
                    <span class="badge ${p.stock <= 0 ? "badge-danger" : p.stock <= p.lowStockThreshold ? "badge-warning" : "badge-success"}">${p.stock} ชิ้น</span>
                  </td>
                  <td>
                    <button class="btn btn-ghost btn-sm" data-action="toggle-active" data-id="${p.id}">
                      ${p.active ? `<span class="badge badge-success">เปิดขาย</span>` : `<span class="badge badge-neutral">ปิดชั่วคราว</span>`}
                    </button>
                  </td>
                  <td style="white-space:nowrap;">
                    <button class="btn btn-outline btn-sm" data-open-product="${p.id}">แก้ไข</button>
                    <button class="btn btn-ghost btn-sm" style="color:var(--danger);" data-action="delete-product" data-id="${p.id}">ลบ</button>
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /* =========================================================
     3. INVENTORY MANAGEMENT
     ========================================================= */
  function renderInventory() {
    const q = ui.invSearch.trim().toLowerCase();
    const list = Store.state.products.filter(
      (p) => !q || p.sku.toLowerCase().includes(q) || (p.barcode && p.barcode.toLowerCase().includes(q)) || p.name.toLowerCase().includes(q)
    );

    return `
      <div class="adm-card">
        <div class="adm-card-head">
          <h2>สต็อกสินค้าคงเหลือ (ค้นหาด้วย SKU หรือ Barcode)</h2>
          <input type="search" id="adm-inv-search" class="form-control" style="width:280px;" placeholder="สแกน Barcode หรือพิมพ์ SKU..." value="${ui.invSearch}" />
        </div>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>SKU</th><th>Barcode</th><th>ชื่อสินค้า</th><th>คงเหลือ</th><th>สถานะ</th><th>ปรับสต็อก</th></tr></thead>
            <tbody>
              ${list.map((p) => `
                <tr>
                  <td class="mono" style="font-weight:600;">${p.sku}</td>
                  <td class="mono" style="color:var(--text-muted);">${p.barcode || "—"}</td>
                  <td>${p.name}</td>
                  <td><strong style="font-size:1rem;">${p.stock}</strong></td>
                  <td>${p.stock <= 0 ? `<span class="badge badge-danger">หมด</span>` : p.stock <= p.lowStockThreshold ? `<span class="badge badge-warning">ใกล้หมด</span>` : `<span class="badge badge-success">ปกติ</span>`}</td>
                  <td><button class="btn btn-outline btn-sm" data-open-stock="${p.id}">รับเข้า / ตัด / ปรับยอด</button></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="adm-card">
        <div class="adm-card-head"><h2>ประวัติการเคลื่อนไหวสต็อกล่าสุด (Stock Ledger)</h2></div>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>วัน-เวลา</th><th>SKU</th><th>สินค้า</th><th>ประเภท</th><th>จำนวน</th><th>คงเหลือหลังทำรายการ</th><th>หมายเหตุ</th></tr></thead>
            <tbody>
              ${Store.state.stockMovements.slice(0, 20).map((m) => `
                <tr>
                  <td style="font-size:0.8rem;color:var(--text-muted);">${new Date(m.createdAt).toLocaleString("th-TH")}</td>
                  <td class="mono">${m.sku}</td>
                  <td>${m.productName}</td>
                  <td><span class="badge ${m.qty >= 0 ? "badge-success" : "badge-warning"}">${m.type}</span></td>
                  <td style="font-weight:700;color:${m.qty >= 0 ? "var(--success)" : "var(--danger)"};">${m.qty >= 0 ? "+" : ""}${m.qty}</td>
                  <td>${m.balanceAfter}</td>
                  <td>${m.note}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /* =========================================================
     4. ORDER MANAGEMENT
     ========================================================= */
  function renderOrders() {
    let list = Store.state.orders;
    if (ui.orderFilter === "pickup") list = list.filter((o) => o.deliveryMethod === "pickup");
    else if (ui.orderFilter !== "all") list = list.filter((o) => o.status === ui.orderFilter);

    return `
      <div class="adm-card">
        <div class="adm-card-head">
          <h2>รายการคำสั่งซื้อทั้งหมด (${list.length})</h2>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${[
              ["all", "ทั้งหมด"],
              ["pending", "รอดำเนินการ"],
              ["processing", "กำลังจัดเตรียม"],
              ["pickup", "รับที่หน้าร้าน"],
              ["completed", "สำเร็จ"],
              ["cancelled", "ยกเลิก"]
            ].map(([val, label]) => `
              <button class="btn ${ui.orderFilter === val ? "btn-dark" : "btn-outline"} btn-sm" data-order-filter="${val}">${label}</button>
            `).join("")}
          </div>
        </div>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>เลขที่คำสั่งซื้อ</th><th>ลูกค้า</th><th>วิธีรับสินค้า</th><th>การชำระเงิน</th><th>สถานะ</th><th>ยอดสุทธิ</th><th>จัดการ</th></tr></thead>
            <tbody>
              ${list.map((o) => `
                <tr>
                  <td class="mono" style="font-weight:700;">${o.id}</td>
                  <td>
                    <div>${o.customerName}</div>
                    <small style="color:var(--text-muted);">${o.customerPhone}</small>
                  </td>
                  <td>${o.deliveryMethod === "pickup" ? `<span class="badge badge-accent">รับที่หน้าร้าน</span>` : `<span class="badge badge-neutral">จัดส่งพัสดุ</span>`}</td>
                  <td><span class="badge ${o.paymentStatus === "paid" ? "badge-success" : "badge-warning"}">${o.paymentStatus === "paid" ? "ชำระแล้ว" : "รอตรวจสอบ"}</span></td>
                  <td><span class="badge ${o.status === "cancelled" ? "badge-danger" : o.status === "completed" ? "badge-success" : "badge-info"}">${o.status}</span></td>
                  <td><strong>${Store.formatTHB(o.total)}</strong></td>
                  <td><button class="btn btn-outline btn-sm" data-open-order="${o.id}">ดูรายละเอียด / อัปเดต</button></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /* =========================================================
     5. CUSTOMERS & MEMBERSHIP
     ========================================================= */
  function renderCustomers() {
    return `
      <div class="adm-card">
        <div class="adm-card-head"><h2>สมาชิกและลูกค้า (${Store.state.customers.length} คน)</h2></div>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>ชื่อลูกค้า</th><th>ติดต่อ</th><th>ระดับสมาชิก</th><th>ยอดซื้อสะสม</th><th>คะแนนสะสม</th><th>จัดการคะแนน</th></tr></thead>
            <tbody>
              ${Store.state.customers.map((c) => `
                <tr>
                  <td><strong>${c.name}</strong></td>
                  <td><div>${c.email}</div><small style="color:var(--text-muted);">${c.phone}</small></td>
                  <td><span class="badge badge-accent">${c.tier}</span></td>
                  <td>${Store.formatTHB(c.totalSpent)}</td>
                  <td><strong style="color:var(--success);">${c.points} คะแนน</strong></td>
                  <td><button class="btn btn-outline btn-sm" data-open-points="${c.id}">+/- ปรับคะแนน</button></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /* =========================================================
     6. PROMOTION MANAGEMENT
     ========================================================= */
  function renderPromotions() {
    return `
      <div class="adm-card">
        <div class="adm-card-head">
          <h2>จัดการโปรโมชั่น & Coupon Code</h2>
          <button class="btn btn-primary btn-sm" data-open-promo="new">+ สร้างโปรโมชั่นใหม่</button>
        </div>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>Coupon Code</th><th>ชื่อโปรโมชั่น</th><th>ส่วนลด</th><th>เงื่อนไข</th><th>ระยะเวลา</th><th>ใช้แล้ว</th><th>สถานะ</th></tr></thead>
            <tbody>
              ${Store.state.promotions.map((pr) => `
                <tr>
                  <td class="mono" style="font-weight:700;color:var(--accent);">${pr.code}</td>
                  <td>${pr.name}</td>
                  <td><strong>${pr.type === "percent" ? `${pr.value}%` : Store.formatTHB(pr.value)}</strong></td>
                  <td>
                    ขั้นต่ำ ${Store.formatTHB(pr.minSpend)}
                    ${pr.pickupOnly ? `<div><span class="badge badge-accent">เฉพาะรับที่หน้าร้าน</span></div>` : ""}
                  </td>
                  <td style="font-size:0.8rem;">${pr.startDate} ถึง ${pr.endDate}</td>
                  <td>${pr.usageCount} ครั้ง</td>
                  <td>
                    <button class="btn btn-ghost btn-sm" data-action="toggle-promo" data-id="${pr.id}">
                      ${pr.active ? `<span class="badge badge-success">เปิดใช้งาน</span>` : `<span class="badge badge-neutral">ปิด</span>`}
                    </button>
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /* =========================================================
     7. CONTENT & SEO MANAGEMENT
     ========================================================= */
  function renderSeo() {
    const sampleProduct = Store.state.products[0];
    return `
      <div class="adm-card">
        <div class="adm-card-head"><h2>จัดการ Banner หน้าแรก</h2></div>
        ${Store.state.banners.map((b) => `
          <div style="padding:12px;border:1px solid var(--border);border-radius:var(--radius-sm);margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:12px;">
            <div>
              <span class="badge badge-accent">${b.badge}</span>
              <div style="font-weight:700;margin-top:4px;">${b.title}</div>
              <small style="color:var(--text-muted);">${b.subtitle}</small>
            </div>
            <span class="badge badge-success">${b.active ? "แสดงผลอยู่" : "ซ่อน"}</span>
          </div>
        `).join("")}
      </div>

      <div class="adm-card">
        <div class="adm-card-head">
          <h2>บทความ & SEO Meta</h2>
          <button class="btn btn-primary btn-sm" data-open-article="new">+ เขียนบทความใหม่</button>
        </div>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>หัวข้อบทความ</th><th>SEO Slug</th><th>Meta Title</th><th>วันที่</th></tr></thead>
            <tbody>
              ${Store.state.articles.map((a) => `
                <tr>
                  <td><strong>${a.title}</strong></td>
                  <td class="mono" style="font-size:0.8rem;">/blog/${a.slug}</td>
                  <td style="font-size:0.82rem;color:var(--text-secondary);">${a.metaTitle}</td>
                  <td>${a.date}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="adm-grid-2">
        <div class="adm-card">
          <div class="adm-card-head"><h3>Auto-Generated Sitemap.xml</h3></div>
          <div class="code-box">${Store.generateSitemapXml().replace(/</g, "&lt;")}</div>
        </div>
        <div class="adm-card">
          <div class="adm-card-head"><h3>Product Structured Data (JSON-LD)</h3></div>
          <div class="code-box">${sampleProduct ? Store.generateProductJsonLd(sampleProduct) : ""}</div>
        </div>
      </div>
    `;
  }

  /* =========================================================
     8. IMPORT CENTER (9-STEP EXCEL IMPORT WORKFLOW)
     ========================================================= */
  function buildValidatedRows() {
    const st = ui.importState;
    const seenInFile = new Set();
    const existingSkus = new Set(Store.state.products.map((p) => p.sku.toUpperCase()));

    st.validatedRows = st.rawRows.map((raw, idx) => {
      const sku = String(raw[st.mapping.sku] || "").trim().toUpperCase();
      const name = String(raw[st.mapping.name] || "").trim();
      const brand = String(raw[st.mapping.brand] || "").trim() || "อื่นๆ";
      const price = Number(raw[st.mapping.price]);
      const stock = Number(raw[st.mapping.stock]);
      const barcode = st.mapping.barcode ? String(raw[st.mapping.barcode] || "").trim() : "";

      const errors = [];
      if (!sku) errors.push("ไม่มีรหัสสินค้า (SKU)");
      if (!name) errors.push("ไม่มีชื่อสินค้า");
      if (isNaN(price) || price < 0) errors.push("ราคาไม่ถูกต้อง");
      if (isNaN(stock) || stock < 0) errors.push("จำนวนสต็อกไม่ถูกต้อง");

      const dupInFile = sku && seenInFile.has(sku);
      if (sku) seenInFile.add(sku);
      const dupInDb = sku && existingSkus.has(sku);

      return {
        rowNum: idx + 1,
        sku,
        name,
        brand,
        price: isNaN(price) ? 0 : price,
        stock: isNaN(stock) ? 0 : stock,
        barcode, // Strictly preserved as-is; NEVER fabricated
        errors,
        dupInFile,
        dupInDb,
        action: dupInDb ? "update" : "create",
        imageDataUrl: st.imageMap[sku] || ""
      };
    });
  }

  function renderImportCenter() {
    const st = ui.importState;
    const stepLabels = [
      "1. Upload Excel",
      "2. Preview ข้อมูล",
      "3. ตรวจคอลัมน์",
      "4. ตรวจ SKU ซ้ำ",
      "5. ตรวจข้อผิดพลาด",
      "6. จับคู่รูปภาพ",
      "7. Preview ก่อนบันทึก",
      "8. ยืนยันนำเข้า",
      "9. รายงานผล"
    ];

    let body = "";
    if (st.step === 1) {
      body = `
        <div style="border:2px dashed var(--border-strong);border-radius:var(--radius-lg);padding:36px;text-align:center;background:var(--bg-page);">
          <h3 style="margin:0 0 8px;">อัปโหลดไฟล์ Excel (.xlsx) หรือ CSV</h3>
          <p style="font-size:0.86rem;color:var(--text-muted);margin-bottom:18px;">
            รองรับคอลัมน์: รหัสสินค้า, ชื่อสินค้า, ยี่ห้อ, ราคา, จำนวนสต็อก (และรองรับสินค้าที่ไม่มี Barcode โดยไม่สร้าง Barcode ปลอม)
          </p>
          <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;">
            <label class="btn btn-primary" style="cursor:pointer;">
              📂 เลือกไฟล์ Excel (.xlsx / .csv)
              <input type="file" id="import-file-input" accept=".xlsx,.xls,.csv" style="display:none;" />
            </label>
            <button class="btn btn-outline" data-action="load-sample-excel">⚡ โหลดไฟล์ Excel ตัวอย่างเพื่อทดลอง 9 ขั้นตอน</button>
          </div>
        </div>
      `;
    } else if (st.step === 2) {
      body = `
        <h3>ขั้นที่ 2: Preview ข้อมูลดิบจากไฟล์ (${st.fileName}) — พบ ${st.rawRows.length} แถว</h3>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr>${st.headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
            <tbody>
              ${st.rawRows.map((r) => `<tr>${st.headers.map((h) => `<td>${r[h] ?? ""}</td>`).join("")}</tr>`).join("")}
            </tbody>
          </table>
        </div>
      `;
    } else if (st.step === 3) {
      const fields = [
        ["sku", "รหัสสินค้า (SKU) *"],
        ["name", "ชื่อสินค้า *"],
        ["brand", "ยี่ห้อ"],
        ["price", "ราคา *"],
        ["stock", "จำนวนสต็อก *"],
        ["barcode", "Barcode (ไม่บังคับ — ว่างได้)"]
      ];
      body = `
        <h3>ขั้นที่ 3: ตรวจสอบและจับคู่ชื่อคอลัมน์</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px;">
          ${fields.map(([key, label]) => `
            <div class="form-group">
              <label class="form-label">${label}</label>
              <select class="form-control" data-map-field="${key}">
                <option value="">-- ไม่ระบุ --</option>
                ${st.headers.map((h) => `<option value="${h}" ${st.mapping[key] === h ? "selected" : ""}>${h}</option>`).join("")}
              </select>
            </div>
          `).join("")}
        </div>
      `;
    } else if (st.step === 4) {
      const dups = st.validatedRows.filter((r) => r.dupInDb || r.dupInFile);
      body = `
        <h3>ขั้นที่ 4: ตรวจสอบรหัสสินค้าซ้ำ (พบซ้ำ ${dups.length} รายการ)</h3>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>SKU</th><th>ชื่อสินค้า</th><th>สถานะซ้ำ</th><th>การจัดการ</th></tr></thead>
            <tbody>
              ${st.validatedRows.map((r, i) => `
                <tr>
                  <td class="mono">${r.sku || "—"}</td>
                  <td>${r.name}</td>
                  <td>${r.dupInDb ? `<span class="badge badge-warning">มีอยู่แล้วในระบบ</span>` : r.dupInFile ? `<span class="badge badge-danger">ซ้ำในไฟล์</span>` : `<span class="badge badge-success">สินค้าใหม่</span>`}</td>
                  <td>
                    ${r.dupInDb ? `
                      <select class="form-control" style="width:auto;" data-dup-action="${i}">
                        <option value="update" ${r.action === "update" ? "selected" : ""}>อัปเดตข้อมูลเดิม</option>
                        <option value="skip" ${r.action === "skip" ? "selected" : ""}>ข้ามรายการนี้</option>
                      </select>
                    ` : "สร้างใหม่"}
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `;
    } else if (st.step === 5) {
      const errCount = st.validatedRows.filter((r) => r.errors.length > 0).length;
      body = `
        <h3>ขั้นที่ 5: ตรวจสอบข้อมูลผิดพลาด (พบข้อผิดพลาด ${errCount} แถว)</h3>
        <p style="font-size:0.84rem;color:var(--text-secondary);">✓ ระบบรองรับสินค้าที่ไม่มี Barcode และจะไม่สร้าง Barcode ปลอมโดยอัตโนมัติ</p>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>แถว</th><th>SKU</th><th>ชื่อสินค้า</th><th>ราคา</th><th>สต็อก</th><th>Barcode</th><th>ผลตรวจ</th></tr></thead>
            <tbody>
              ${st.validatedRows.map((r) => `
                <tr>
                  <td>#${r.rowNum}</td>
                  <td class="mono">${r.sku || "—"}</td>
                  <td>${r.name || "—"}</td>
                  <td>${r.price}</td>
                  <td>${r.stock}</td>
                  <td class="mono">${r.barcode || "ไม่มี (อนุญาต)"}</td>
                  <td>${r.errors.length ? `<span class="badge badge-danger">${r.errors.join(", ")}</span>` : `<span class="badge badge-success">ผ่าน</span>`}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `;
    } else if (st.step === 6) {
      body = `
        <h3>ขั้นที่ 6: จับคู่รูปภาพสินค้าจากคอมพิวเตอร์ด้วยรหัสสินค้า (SKU)</h3>
        <p style="font-size:0.86rem;color:var(--text-secondary);">ตั้งชื่อไฟล์รูปภาพให้ตรงกับรหัสสินค้า เช่น <span class="mono">PIR-PZERO-28.jpg</span> แล้วอัปโหลดพร้อมกันได้เลย (ระบบจะจับคู่ให้โดยอัตโนมัติ)</p>
        <label class="btn btn-outline btn-sm" style="margin-bottom:14px;cursor:pointer;">
          🖼️ เลือกไฟล์รูปภาพสินค้า (เลือกได้หลายไฟล์)
          <input type="file" id="import-images-input" accept="image/*" multiple style="display:none;" />
        </label>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>SKU</th><th>ชื่อสินค้า</th><th>รูปภาพที่จับคู่แล้ว</th></tr></thead>
            <tbody>
              ${st.validatedRows.filter((r) => r.errors.length === 0).map((r) => `
                <tr>
                  <td class="mono">${r.sku}</td>
                  <td>${r.name}</td>
                  <td>${r.imageDataUrl ? `<img src="${r.imageDataUrl}" style="width:44px;height:44px;object-fit:cover;border-radius:6px;" />` : `<span class="badge badge-neutral">ยังไม่พบรูป (ใช้ภาพมาตรฐานได้)</span>`}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `;
    } else if (st.step === 7) {
      const valid = st.validatedRows.filter((r) => r.errors.length === 0 && r.action !== "skip");
      body = `
        <h3>ขั้นที่ 7: Preview ผลลัพธ์ก่อนบันทึก (${valid.length} รายการพร้อมนำเข้า)</h3>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>SKU</th><th>ชื่อสินค้า</th><th>ยี่ห้อ</th><th>ราคา</th><th>สต็อก</th><th>Barcode</th><th>การดำเนินการ</th></tr></thead>
            <tbody>
              ${valid.map((r) => `
                <tr>
                  <td class="mono">${r.sku}</td>
                  <td>${r.name}</td>
                  <td>${r.brand}</td>
                  <td>${Store.formatTHB(r.price)}</td>
                  <td>${r.stock}</td>
                  <td class="mono">${r.barcode || "—"}</td>
                  <td><span class="badge ${r.action === "update" ? "badge-warning" : "badge-success"}">${r.action === "update" ? "อัปเดต" : "เพิ่มใหม่"}</span></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `;
    } else if (st.step === 8) {
      const valid = st.validatedRows.filter((r) => r.errors.length === 0 && r.action !== "skip");
      body = `
        <div style="text-align:center;padding:32px;">
          <h3>ขั้นที่ 8: ยืนยันการนำเข้าข้อมูลสินค้า ${valid.length} รายการ</h3>
          <p style="color:var(--text-secondary);margin-bottom:20px;">เมื่อยืนยันแล้ว สินค้าใหม่จะปรากฏบน Customer Storefront และบันทึกเข้า Stock Ledger ทันที</p>
          <button class="btn btn-primary btn-lg" data-action="commit-import">✓ ยืนยันการนำเข้าตอนนี้</button>
        </div>
      `;
    } else if (st.step === 9 && st.report) {
      const invalidCount = st.validatedRows.filter((r) => r.errors.length > 0).length;
      body = `
        <div style="text-align:center;padding:28px;">
          <span class="badge badge-success" style="font-size:0.9rem;padding:6px 14px;">นำเข้าข้อมูลเสร็จสมบูรณ์</span>
          <h2 style="margin:14px 0 18px;">รายงานผลการนำเข้าสินค้า</h2>
          <div class="adm-kpi-grid" style="max-width:760px;margin:0 auto 22px;">
            <div class="adm-kpi-card"><div class="adm-kpi-label">เพิ่มสินค้าใหม่</div><div class="adm-kpi-value" style="color:var(--success);">${st.report.created}</div></div>
            <div class="adm-kpi-card"><div class="adm-kpi-label">อัปเดตสินค้าเดิม</div><div class="adm-kpi-value" style="color:var(--info);">${st.report.updated}</div></div>
            <div class="adm-kpi-card"><div class="adm-kpi-label">ข้าม (ซ้ำ)</div><div class="adm-kpi-value">${st.report.skipped}</div></div>
            <div class="adm-kpi-card"><div class="adm-kpi-label">ไม่ผ่านตรวจ (Error)</div><div class="adm-kpi-value" style="color:var(--danger);">${invalidCount}</div></div>
          </div>
          <div style="display:flex;justify-content:center;gap:10px;">
            <button class="btn btn-primary" data-tab="products">ไปหน้ารายการสินค้า</button>
            <button class="btn btn-outline" data-action="reset-import">นำเข้าไฟล์ใหม่อีกครั้ง</button>
          </div>
        </div>
      `;
    }

    return `
      <div class="adm-card">
        <div class="adm-stepper">
          ${stepLabels.map((lbl, idx) => {
            const n = idx + 1;
            const cls = n === st.step ? "active" : n < st.step ? "done" : "";
            return `<div class="adm-step ${cls}">${lbl}</div>`;
          }).join("")}
        </div>
        ${body}
        ${st.step >= 2 && st.step <= 7 ? `
          <div style="display:flex;justify-content:space-between;margin-top:20px;padding-top:16px;border-top:1px solid var(--border);">
            <button class="btn btn-outline" data-import-step="${st.step - 1}">← ย้อนกลับ</button>
            <button class="btn btn-primary" data-import-step="${st.step + 1}">ขั้นตอนถัดไป →</button>
          </div>
        ` : ""}
      </div>
    `;
  }

  /* =========================================================
     9. STOCK-IN SCANNER (UNIT / BOX / BUNDLE RECEIVING)
     ========================================================= */
  function addDraftItem(product, unitName, packQty, scanCount, matchedCode) {
    const key = `${product.id}__${unitName}__${packQty}`;
    const existing = ui.scanState.draft.find((d) => d.key === key);
    if (existing) {
      existing.scanCount += scanCount;
    } else {
      ui.scanState.draft.unshift({
        key,
        productId: product.id,
        sku: product.sku,
        name: product.name,
        unitName,
        packQty,
        scanCount,
        matchedCode
      });
    }
  }

  function handleScanInput(rawInput) {
    let text = String(rawInput || "").trim();
    if (!text) return;
    let count = ui.scanState.multiplier || 1;

    // Support shorthand like "2*14019238007821"
    const multMatch = text.match(/^(\d+)\*(.+)$/);
    if (multMatch) {
      count = Math.max(1, Number(multMatch[1]));
      text = multMatch[2].trim();
    }

    const found = Store.resolveScanCode(text);
    if (found) {
      addDraftItem(found.product, found.unitName, found.packQty, count, found.matchedCode);
      const totalAdded = count * found.packQty;
      window.showToast(`สแกนพบ ${found.product.sku}: +${totalAdded} ชิ้น (${count} × ${found.unitName})`, "success");
      ui.scanState.multiplier = 1;
      render();
      const inp = document.getElementById("scan-code-input");
      if (inp) inp.focus();
    } else {
      ui.modal = { type: "bind_barcode", data: { code: text, count } };
      render();
    }
  }

  function renderStockInScanner() {
    const st = ui.scanState;
    const totalUnits = st.draft.reduce((s, d) => s + d.scanCount * d.packQty, 0);
    const packList = Store.state.products.flatMap((p) =>
      (p.packBarcodes || []).map((pk) => ({ sku: p.sku, name: p.name, ...pk }))
    );

    return `
      <div class="adm-grid-2">
        <div class="adm-card">
          <div class="adm-card-head">
            <h2>🔫 ยิงบาร์โค้ดรับสินค้าเข้า (รองรับชิ้น / กล่อง / มัด)</h2>
            <span class="badge badge-info">USB / Bluetooth Scanner Ready</span>
          </div>

          <form id="stockin-scan-form" style="display:flex;gap:10px;margin-bottom:12px;flex-wrap:wrap;">
            <input id="scan-code-input" class="form-control mono" style="flex:1;min-width:220px;font-size:1rem;" placeholder="ยิงบาร์โค้ดชิ้น, บาร์โค้ดกล่อง, SKU หรือพิมพ์ 2*รหัส แล้วกด Enter" autocomplete="off" />
            <button type="submit" class="btn btn-primary">สแกน / เพิ่ม</button>
          </form>

          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
            <span style="font-size:0.82rem;color:var(--text-secondary);font-weight:600;">ตัวคูณด่วน (Multiplier):</span>
            ${[1, 5, 10, 12, 25].map((m) => `
              <button type="button" class="btn ${st.multiplier === m ? "btn-dark" : "btn-outline"} btn-sm" data-scan-mult="${m}">×${m}</button>
            `).join("")}
          </div>

          <div style="background:var(--bg-page);border:1px solid var(--border);border-radius:var(--radius-md);padding:12px 14px;">
            <div style="font-size:0.8rem;font-weight:700;color:var(--text-secondary);margin-bottom:8px;">⚡ ทดลองยิงบาร์โค้ดจำลอง (คลิกเพื่อทดสอบ):</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" data-demo-scan="4550170446253">โซ่ 1 ชิ้น (4550170446253)</button>
              <button type="button" class="btn btn-outline btn-sm" data-demo-scan="14019238007821">ยาง GP5000 1 กล่อง=10 เส้น</button>
              <button type="button" class="btn btn-outline btn-sm" data-demo-scan="15037835865001">Muc-Off 1 แพ็ก=12 ขวด</button>
              <button type="button" class="btn btn-outline btn-sm" data-demo-scan="8859999000123">บาร์โค้ดกล่องใหม่ (ยังไม่ผูก)</button>
            </div>
          </div>
        </div>

        <div class="adm-card">
          <div class="adm-card-head">
            <h3>📦 รับเข้าแบบไม่มีบาร์โค้ด (เลือก SKU + จำนวนแพ็ก)</h3>
          </div>
          <form id="manual-pack-form">
            <div class="form-group">
              <label class="form-label">เลือกสินค้า</label>
              <select name="productId" class="form-control">
                ${Store.state.products.map((p) => `<option value="${p.id}">${p.sku} — ${p.name.slice(0, 36)}</option>`).join("")}
              </select>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div class="form-group"><label class="form-label">จำนวนกล่อง/มัด</label><input type="number" min="1" name="scanCount" class="form-control" value="1" /></div>
              <div class="form-group"><label class="form-label">ชิ้นต่อกล่อง/มัด</label><input type="number" min="1" name="packQty" class="form-control" value="10" /></div>
            </div>
            <button type="submit" class="btn btn-dark btn-sm" style="width:100%;">+ เพิ่มลงบิลรับเข้า</button>
          </form>
        </div>
      </div>

      <div class="adm-card">
        <div class="adm-card-head">
          <div>
            <h2>บิลรับสินค้าเข้า (Draft) — รวม ${totalUnits} ชิ้น</h2>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <input id="scan-ref-note" class="form-control" style="width:240px;" placeholder="เลขที่ใบส่งของ / PO (ไม่บังคับ)" value="${st.refNote}" />
            <button class="btn btn-primary" data-action="commit-stockin" ${st.draft.length === 0 ? "disabled" : ""}>✓ ยืนยันรับเข้าสต็อก (${totalUnits} ชิ้น)</button>
          </div>
        </div>

        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>SKU</th><th>สินค้า</th><th>หน่วยที่สแกน</th><th>จำนวนที่ยิง</th><th>รวมเข้าสต็อก (หน่วยย่อย)</th><th>ลบ</th></tr></thead>
            <tbody>
              ${st.draft.map((d, idx) => `
                <tr>
                  <td class="mono" style="font-weight:600;">${d.sku}</td>
                  <td>${d.name}</td>
                  <td><span class="badge ${d.packQty > 1 ? "badge-accent" : "badge-neutral"}">${d.unitName}</span></td>
                  <td>
                    <div style="display:inline-flex;align-items:center;gap:6px;">
                      <button class="btn btn-outline btn-sm" data-draft-dec="${idx}">−</button>
                      <strong>${d.scanCount}</strong>
                      <button class="btn btn-outline btn-sm" data-draft-inc="${idx}">+</button>
                    </div>
                  </td>
                  <td><strong style="color:var(--success);font-size:1rem;">+${d.scanCount * d.packQty} ชิ้น</strong></td>
                  <td><button class="btn btn-ghost btn-sm" style="color:var(--danger);" data-draft-del="${idx}">✕</button></td>
                </tr>
              `).join("") || `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:24px;">ยังไม่มีรายการ — ยิงบาร์โค้ดหรือกดปุ่มทดลองด้านบนได้เลย</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div class="adm-card">
        <div class="adm-card-head"><h3>รายการบาร์โค้ดกล่อง/มัดที่ผูกไว้ในระบบ (${packList.length} รายการ)</h3></div>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>บาร์โค้ดกล่อง/มัด</th><th>SKU</th><th>ชื่อสินค้า</th><th>หน่วยบรรจุ</th><th>ตัวคูณ (ชิ้น)</th></tr></thead>
            <tbody>
              ${packList.map((pk) => `
                <tr>
                  <td class="mono" style="font-weight:600;">${pk.code}</td>
                  <td class="mono">${pk.sku}</td>
                  <td>${pk.name}</td>
                  <td>${pk.unitName}</td>
                  <td><span class="badge badge-success">×${pk.packQty}</span></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /* =========================================================
     MODALS (Product, Stock, Order, Promo, Points, Article, Bind Barcode)
     ========================================================= */
  function renderModal() {
    if (!ui.modal) return "";
    const { type, data } = ui.modal;

    if (type === "product") {
      const p = data || { sku: "", barcode: "", name: "", brand: Store.state.brands[0], categoryId: Store.state.categories[0]?.id, price: 0, compareAtPrice: 0, stock: 0, lowStockThreshold: 3, description: "", image: "" };
      return `
        <div class="modal-backdrop">
          <form class="modal-card" id="modal-product-form">
            <div class="modal-header"><h3>${p.id ? "แก้ไขสินค้า" : "เพิ่มสินค้าใหม่"}</h3><button type="button" class="btn btn-ghost btn-sm" data-close-modal>✕</button></div>
            <div class="modal-body">
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                <div class="form-group"><label class="form-label">รหัสสินค้า (SKU) *</label><input required name="sku" class="form-control mono" value="${p.sku}" /></div>
                <div class="form-group"><label class="form-label">Barcode (ไม่บังคับ — ว่างได้)</label><input name="barcode" class="form-control mono" value="${p.barcode || ""}" placeholder="ปล่อยว่างได้หากไม่มีบาร์โค้ด" /></div>
              </div>
              <div class="form-group"><label class="form-label">ชื่อสินค้า *</label><input required name="name" class="form-control" value="${p.name}" /></div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                <div class="form-group">
                  <label class="form-label">หมวดหมู่</label>
                  <select name="categoryId" class="form-control">
                    ${Store.state.categories.map((c) => `<option value="${c.id}" ${p.categoryId === c.id ? "selected" : ""}>${c.name}</option>`).join("")}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">ยี่ห้อ</label>
                  <input name="brand" list="brand-list" class="form-control" value="${p.brand}" />
                  <datalist id="brand-list">${Store.state.brands.map((b) => `<option value="${b}"></option>`).join("")}</datalist>
                </div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;">
                <div class="form-group"><label class="form-label">ราคาขาย (บาท) *</label><input required type="number" name="price" class="form-control" value="${p.price}" /></div>
                <div class="form-group"><label class="form-label">ราคาก่อนลด</label><input type="number" name="compareAtPrice" class="form-control" value="${p.compareAtPrice || 0}" /></div>
                <div class="form-group"><label class="form-label">จำนวนสต็อก</label><input required type="number" name="stock" class="form-control" value="${p.stock}" /></div>
              </div>
              <div class="form-group"><label class="form-label">รายละเอียดสินค้า</label><textarea name="description" class="form-control">${p.description || ""}</textarea></div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" data-close-modal>ยกเลิก</button>
              <button type="submit" class="btn btn-primary">บันทึกสินค้า</button>
            </div>
          </form>
        </div>
      `;
    }

    if (type === "stock") {
      const p = Store.getProductById(data);
      return `
        <div class="modal-backdrop">
          <form class="modal-card" id="modal-stock-form" style="max-width:480px;">
            <div class="modal-header"><h3>จัดการสต็อก — ${p.sku}</h3><button type="button" class="btn btn-ghost btn-sm" data-close-modal>✕</button></div>
            <div class="modal-body">
              <p style="margin-top:0;"><strong>${p.name}</strong><br/>คงเหลือปัจจุบัน: <strong>${p.stock} ชิ้น</strong></p>
              <div class="form-group">
                <label class="form-label">ประเภทรายการ</label>
                <select name="mode" class="form-control">
                  <option value="in">รับสินค้าเข้า (+)</option>
                  <option value="out">ตัดสต็อก (−)</option>
                  <option value="adjust">ปรับปรุงยอดคงเหลือเป็น (=)</option>
                </select>
              </div>
              <div class="form-group"><label class="form-label">จำนวน *</label><input required type="number" min="0" name="qty" class="form-control" value="5" /></div>
              <div class="form-group"><label class="form-label">หมายเหตุ</label><input name="note" class="form-control" placeholder="เช่น รับเข้าจากผู้นำเข้า / ขายหน้าร้าน" /></div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" data-close-modal>ยกเลิก</button>
              <button type="submit" class="btn btn-primary">ยืนยันการปรับสต็อก</button>
            </div>
          </form>
        </div>
      `;
    }

    if (type === "order") {
      const o = Store.state.orders.find((x) => x.id === data);
      return `
        <div class="modal-backdrop">
          <form class="modal-card" id="modal-order-form">
            <div class="modal-header"><h3>คำสั่งซื้อ #${o.id}</h3><button type="button" class="btn btn-ghost btn-sm" data-close-modal>✕</button></div>
            <div class="modal-body">
              <div style="margin-bottom:14px;font-size:0.88rem;">
                <strong>ลูกค้า:</strong> ${o.customerName} (${o.customerPhone})<br/>
                <strong>การรับสินค้า:</strong> ${o.deliveryMethod === "pickup" ? "รับที่หน้าร้าน" : o.shippingAddress}
              </div>
              <table class="adm-table" style="margin-bottom:16px;">
                <thead><tr><th>สินค้า</th><th>จำนวน</th><th>รวม</th></tr></thead>
                <tbody>${o.items.map((i) => `<tr><td>${i.name}</td><td>${i.qty}</td><td>${Store.formatTHB(i.price * i.qty)}</td></tr>`).join("")}</tbody>
              </table>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                <div class="form-group">
                  <label class="form-label">สถานะคำสั่งซื้อ</label>
                  <select name="status" class="form-control">
                    ${["pending", "processing", "ready_for_pickup", "shipped", "completed", "cancelled"].map((s) => `<option value="${s}" ${o.status === s ? "selected" : ""}>${s}</option>`).join("")}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">สถานะการชำระเงิน</label>
                  <select name="paymentStatus" class="form-control">
                    <option value="pending" ${o.paymentStatus === "pending" ? "selected" : ""}>รอชำระเงิน</option>
                    <option value="paid" ${o.paymentStatus === "paid" ? "selected" : ""}>ชำระเงินแล้ว</option>
                  </select>
                </div>
              </div>
              <div class="form-group"><label class="form-label">เลขพัสดุ (Tracking Number)</label><input name="trackingNumber" class="form-control mono" value="${o.trackingNumber || ""}" placeholder="TH..." /></div>
              <label style="font-size:0.84rem;display:flex;align-items:center;gap:8px;">
                <input type="checkbox" name="restockOnCancel" checked /> คืนสต็อกสินค้าอัตโนมัติหากเปลี่ยนสถานะเป็นยกเลิก (cancelled)
              </label>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" data-close-modal>ปิด</button>
              <button type="submit" class="btn btn-primary">บันทึกสถานะ</button>
            </div>
          </form>
        </div>
      `;
    }

    if (type === "promo") {
      return `
        <div class="modal-backdrop">
          <form class="modal-card" id="modal-promo-form" style="max-width:500px;">
            <div class="modal-header"><h3>สร้างโปรโมชั่น / Coupon Code</h3><button type="button" class="btn btn-ghost btn-sm" data-close-modal>✕</button></div>
            <div class="modal-body">
              <div class="form-group"><label class="form-label">ชื่อโปรโมชั่น *</label><input required name="name" class="form-control" /></div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                <div class="form-group"><label class="form-label">Coupon Code *</label><input required name="code" class="form-control mono" placeholder="SUMMER200" /></div>
                <div class="form-group"><label class="form-label">ประเภท</label><select name="type" class="form-control"><option value="fixed">ลดเป็นบาท</option><option value="percent">ลดเป็น %</option></select></div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                <div class="form-group"><label class="form-label">มูลค่าส่วนลด *</label><input required type="number" name="value" class="form-control" value="200" /></div>
                <div class="form-group"><label class="form-label">ยอดซื้อขั้นต่ำ (บาท)</label><input type="number" name="minSpend" class="form-control" value="1500" /></div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                <div class="form-group"><label class="form-label">วันเริ่มต้น</label><input type="date" name="startDate" class="form-control" value="2026-12-17" /></div>
                <div class="form-group"><label class="form-label">วันสิ้นสุด</label><input type="date" name="endDate" class="form-control" value="2027-01-31" /></div>
              </div>
              <label style="font-size:0.86rem;display:flex;align-items:center;gap:8px;"><input type="checkbox" name="pickupOnly" /> ใช้ได้เฉพาะการรับสินค้าที่หน้าร้านเท่านั้น</label>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" data-close-modal>ยกเลิก</button>
              <button type="submit" class="btn btn-primary">สร้างโปรโมชั่น</button>
            </div>
          </form>
        </div>
      `;
    }

    if (type === "points") {
      const c = Store.state.customers.find((x) => x.id === data);
      return `
        <div class="modal-backdrop">
          <form class="modal-card" id="modal-points-form" style="max-width:440px;">
            <div class="modal-header"><h3>ปรับคะแนนสะสม — ${c.name}</h3><button type="button" class="btn btn-ghost btn-sm" data-close-modal>✕</button></div>
            <div class="modal-body">
              <p style="margin-top:0;">คะแนนปัจจุบัน: <strong>${c.points} คะแนน</strong></p>
              <div class="form-group"><label class="form-label">จำนวนคะแนน (ใส่ค่าบวกเพื่อเพิ่ม หรือค่าลบเพื่อหัก)</label><input required type="number" name="delta" class="form-control" value="100" /></div>
              <div class="form-group"><label class="form-label">หมายเหตุ</label><input required name="note" class="form-control" value="โบนัสพิเศษจากหน้าร้าน" /></div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" data-close-modal>ยกเลิก</button>
              <button type="submit" class="btn btn-primary">บันทึกคะแนน</button>
            </div>
          </form>
        </div>
      `;
    }

    if (type === "article") {
      return `
        <div class="modal-backdrop">
          <form class="modal-card" id="modal-article-form">
            <div class="modal-header"><h3>เขียนบทความใหม่ (พร้อม SEO Meta)</h3><button type="button" class="btn btn-ghost btn-sm" data-close-modal>✕</button></div>
            <div class="modal-body">
              <div class="form-group"><label class="form-label">หัวข้อบทความ *</label><input required name="title" class="form-control" /></div>
              <div class="form-group"><label class="form-label">หมวดหมู่</label><input name="category" class="form-control" value="คู่มือเลือกซื้อ" /></div>
              <div class="form-group"><label class="form-label">บทคัดย่อ</label><input name="excerpt" class="form-control" /></div>
              <div class="form-group"><label class="form-label">เนื้อหาบทความ *</label><textarea required name="content" class="form-control" style="min-height:120px;"></textarea></div>
              <div class="form-group"><label class="form-label">SEO Meta Title</label><input name="metaTitle" class="form-control" /></div>
              <div class="form-group"><label class="form-label">SEO Meta Description</label><input name="metaDescription" class="form-control" /></div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" data-close-modal>ยกเลิก</button>
              <button type="submit" class="btn btn-primary">เผยแพร่บทความ</button>
            </div>
          </form>
        </div>
      `;
    }
    if (type === "bind_barcode") {
      return `
        <div class="modal-backdrop">
          <form class="modal-card" id="modal-bind-barcode-form" style="max-width:500px;">
            <div class="modal-header"><h3>ไม่พบบาร์โค้ด ${data.code} — ผูกกับสินค้าเดิม</h3><button type="button" class="btn btn-ghost btn-sm" data-close-modal>✕</button></div>
            <div class="modal-body">
              <p style="margin-top:0;font-size:0.86rem;color:var(--text-secondary);">ผูกบาร์โค้ดใหม่นี้ (เช่น บาร์โค้ดข้างกล่องหรือมัด) เข้ากับสินค้าที่มีอยู่ เพื่อใช้สแกนรับเข้าอัตโนมัติในครั้งถัดไป</p>
              <div class="form-group">
                <label class="form-label">เลือกสินค้าที่จะผูก *</label>
                <select name="productId" class="form-control">
                  ${Store.state.products.map((p) => `<option value="${p.id}">${p.sku} — ${p.name}</option>`).join("")}
                </select>
              </div>
              <div style="display:grid;grid-template-columns:1.2fr 0.8fr;gap:12px;">
                <div class="form-group"><label class="form-label">ชื่อหน่วยบรรจุ *</label><input required name="unitName" class="form-control" value="กล่อง (25 ชิ้น)" /></div>
                <div class="form-group"><label class="form-label">จำนวนชิ้นต่อกล่อง/มัด *</label><input required type="number" min="1" name="packQty" class="form-control" value="25" /></div>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" data-close-modal>ยกเลิก</button>
              <button type="submit" class="btn btn-primary">ผูกบาร์โค้ด & เพิ่มลงบิลรับเข้า</button>
            </div>
          </form>
        </div>
      `;
    }
    return "";
  }

  /* =========================================================
     MASTER RENDER
     ========================================================= */
  function render() {
    const root = document.getElementById("admin-root");
    if (!root) return;

    const titles = {
      dashboard: "ภาพรวมร้านค้า (Dashboard)",
      products: "จัดการสินค้า (Product Management)",
      inventory: "จัดการคลังสินค้า (Inventory Management)",
      stockin: "สแกนรับสินค้าเข้า (Stock-In Scanner — ชิ้น / กล่อง / มัด)",
      orders: "จัดการคำสั่งซื้อ (Order Management)",
      customers: "ลูกค้าและสมาชิก (Customer & Membership)",
      promotions: "โปรโมชั่นและคูปอง (Promotion Management)",
      seo: "คอนเทนต์และ SEO (Content & SEO)",
      import: "นำเข้าสินค้าจาก Excel (Import Center — 9 Steps)"
    };

    let view = "";
    if (ui.tab === "dashboard") view = renderDashboard();
    else if (ui.tab === "products") view = renderProducts();
    else if (ui.tab === "inventory") view = renderInventory();
    else if (ui.tab === "stockin") view = renderStockInScanner();
    else if (ui.tab === "orders") view = renderOrders();
    else if (ui.tab === "customers") view = renderCustomers();
    else if (ui.tab === "promotions") view = renderPromotions();
    else if (ui.tab === "seo") view = renderSeo();
    else if (ui.tab === "import") view = renderImportCenter();

    root.innerHTML = `
      <div class="adm-layout">
        ${ui.mobileSidebarOpen ? `<div class="adm-sidebar-backdrop" data-action="close-drawer"></div>` : ""}
        <aside class="adm-sidebar ${ui.mobileSidebarOpen ? "open" : ""}">
          <div class="adm-brand">
            <div class="adm-brand-mark">BS</div>
            <div>
              <div style="font-weight:800;color:#fff;font-size:0.98rem;">BIKE STORE OS</div>
              <div style="font-size:0.7rem;color:#94a3b8;">Admin Console</div>
            </div>
          </div>

          <div class="adm-nav-group">หลัก</div>
          <button class="adm-nav-item ${ui.tab === "dashboard" ? "active" : ""}" data-tab="dashboard">📊 Dashboard</button>
          <button class="adm-nav-item ${ui.tab === "orders" ? "active" : ""}" data-tab="orders">🧾 คำสั่งซื้อ (${Store.state.orders.length})</button>

          <div class="adm-nav-group">สินค้าและคลัง</div>
          <button class="adm-nav-item ${ui.tab === "products" ? "active" : ""}" data-tab="products">🚲 จัดการสินค้า</button>
          <button class="adm-nav-item ${ui.tab === "inventory" ? "active" : ""}" data-tab="inventory">📦 สต็อกและคลังสินค้า</button>
          <button class="adm-nav-item ${ui.tab === "stockin" ? "active" : ""}" data-tab="stockin">🔫 สแกนรับเข้า (Stock-In)</button>
          <button class="adm-nav-item ${ui.tab === "import" ? "active" : ""}" data-tab="import">📥 Import Center (Excel)</button>

          <div class="adm-nav-group">การตลาดและลูกค้า</div>
          <button class="adm-nav-item ${ui.tab === "customers" ? "active" : ""}" data-tab="customers">👥 ลูกค้าและสมาชิก</button>
          <button class="adm-nav-item ${ui.tab === "promotions" ? "active" : ""}" data-tab="promotions">🏷️ โปรโมชั่น & คูปอง</button>
          <button class="adm-nav-item ${ui.tab === "seo" ? "active" : ""}" data-tab="seo">🌐 Content & SEO</button>

          <div class="adm-sidebar-footer">
            <a href="index.html" class="btn btn-primary btn-sm" data-switch-mode="storefront" style="width:100%;">↗ เปิดหน้าบ้าน (Storefront)</a>
            <button class="btn adm-reset-btn btn-sm" style="width:100%;" data-action="reset-demo">↺ รีเซ็ตข้อมูลตัวอย่าง</button>
          </div>
        </aside>

        <div class="adm-main">
          <header class="adm-topbar">
            <div style="display:flex;align-items:center;gap:10px;min-width:0;">
              <button class="btn btn-outline btn-sm adm-menu-toggle" data-action="toggle-drawer">☰ เมนู</button>
              <h1 style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${titles[ui.tab]}</h1>
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
              ${!ui.adminAuth.offline && ui.adminAuth.checked ? (
                !ui.adminAuth.configured
                  ? `<span class="badge badge-danger">⚠ ยังไม่ตั้ง ADMIN_PIN ใน Cloudflare</span>`
                  : ui.adminAuth.authenticated
                    ? `<button class="btn btn-outline btn-sm" data-action="admin-logout">🔓 Admin Signed In</button>`
                    : `<button class="btn btn-primary btn-sm" data-action="open-admin-login">🔐 เข้าสู่ระบบแอดมิน (ซิงก์ D1)</button>`
              ) : ""}
              <span class="badge badge-success">● Synced with Storefront</span>
            </div>
          </header>
          ${!ui.adminAuth.offline && ui.adminAuth.checked && !ui.adminAuth.authenticated ? `
            <div style="margin:14px 24px 0;padding:12px 16px;border-radius:10px;background:${ui.adminAuth.configured ? "#fff7ed" : "#fef2f2"};border:1px solid ${ui.adminAuth.configured ? "#fdba74" : "#fecaca"};display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;font-size:0.86rem;">
              <div>
                ${ui.adminAuth.configured
                  ? `<strong>โหมดดูอย่างเดียว:</strong> กรุณาเข้าสู่ระบบด้วย <code>ADMIN_PIN</code> เพื่อบันทึกการแก้ไขขึ้น Cloudflare D1 (ป้องกันบอทเขียนทับข้อมูล)`
                  : `<strong>ยังไม่ได้ตั้งค่า ADMIN_PIN:</strong> กรุณาเพิ่มตัวแปร <code>ADMIN_PIN</code> ใน Cloudflare Pages → Settings → Environment variables ก่อนบันทึกข้อมูลขึ้น D1`}
              </div>
              ${ui.adminAuth.configured ? `<button class="btn btn-primary btn-sm" data-action="open-admin-login">กรอก ADMIN_PIN</button>` : ""}
            </div>
          ` : ""}
          <main class="adm-content">${view}</main>
        </div>
      </div>
      ${renderModal()}
      ${ui.adminAuth.showLogin ? `
        <div class="adm-modal-backdrop" data-action="close-admin-login">
          <div class="adm-modal" style="max-width:420px;" onclick="event.stopPropagation()">
            <h2>เข้าสู่ระบบผู้ดูแล (Admin PIN)</h2>
            <p style="font-size:0.86rem;color:var(--text-muted);margin-top:0;">ยืนยันตัวตนเพื่อบันทึกข้อมูลสินค้า สต็อก และออเดอร์ขึ้น Cloudflare D1</p>
            ${ui.adminAuth.error ? `<div style="padding:10px 12px;border-radius:8px;background:#fef2f2;color:#b91c1c;font-size:0.84rem;margin-bottom:12px;">${ui.adminAuth.error}</div>` : ""}
            <form id="admin-login-form">
              <div class="form-group">
                <label class="form-label">ADMIN_PIN</label>
                <input required type="password" name="pin" class="form-control" placeholder="กรอกรหัส ADMIN_PIN" autofocus />
              </div>
              <div style="display:flex;gap:10px;justify-content:flex-end;">
                <button type="button" class="btn btn-outline" data-action="close-admin-login">ยกเลิก</button>
                <button type="submit" class="btn btn-primary">ยืนยันและเชื่อมต่อ D1</button>
              </div>
            </form>
          </div>
        </div>
      ` : ""}
    `;

    bindEvents();
  }

  function bindEvents() {
    const root = document.getElementById("admin-root");
    if (!root) return;

    root.querySelectorAll("[data-action='open-admin-login']").forEach((el) => {
      el.onclick = () => { ui.adminAuth.showLogin = true; ui.adminAuth.error = ""; render(); };
    });
    root.querySelectorAll("[data-action='close-admin-login']").forEach((el) => {
      el.onclick = () => { ui.adminAuth.showLogin = false; ui.adminAuth.error = ""; render(); };
    });
    root.querySelectorAll("[data-action='admin-logout']").forEach((el) => {
      el.onclick = () => {
        Store.adapter.setAdminToken("");
        ui.adminAuth.authenticated = false;
        window.showToast("ออกจากระบบแอดมินแล้ว", "info");
        render();
      };
    });
    const adminLoginForm = document.getElementById("admin-login-form");
    if (adminLoginForm) {
      adminLoginForm.onsubmit = async (e) => {
        e.preventDefault();
        const pin = new FormData(adminLoginForm).get("pin");
        try {
          await Store.adapter.adminLogin(pin);
          ui.adminAuth.authenticated = true;
          ui.adminAuth.configured = true;
          ui.adminAuth.showLogin = false;
          ui.adminAuth.error = "";
          window.showToast("เข้าสู่ระบบแอดมินและเชื่อมต่อ D1 สำเร็จ", "success");
          if (!Store.adapter.remoteHasData) {
            Store.commit();
          }
          render();
        } catch (err) {
          ui.adminAuth.error = err.message;
          render();
        }
      };
    }

    root.querySelectorAll("[data-action='toggle-drawer']").forEach((el) => {
      el.onclick = () => { ui.mobileSidebarOpen = !ui.mobileSidebarOpen; render(); };
    });
    root.querySelectorAll("[data-action='close-drawer']").forEach((el) => {
      el.onclick = () => { ui.mobileSidebarOpen = false; render(); };
    });
    root.querySelectorAll("[data-tab]").forEach((el) => {
      el.onclick = () => setTab(el.dataset.tab);
    });
    root.querySelectorAll("[data-close-modal]").forEach((el) => {
      el.onclick = () => { ui.modal = null; render(); };
    });
    root.querySelectorAll("[data-action='reset-demo']").forEach((el) => {
      el.onclick = () => {
        if (confirm("รีเซ็ตข้อมูลทั้งหมดกลับเป็นค่าเริ่มต้น?")) {
          Store.resetDemoData();
          window.showToast("รีเซ็ตข้อมูลตัวอย่างแล้ว", "info");
        }
      };
    });

    // Search inputs (preserve focus & caret position across re-renders)
    const prodSearch = document.getElementById("adm-prod-search");
    if (prodSearch) {
      prodSearch.oninput = (e) => {
        const pos = e.target.selectionStart;
        ui.productSearch = e.target.value;
        render();
        const next = document.getElementById("adm-prod-search");
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      };
    }
    const invSearch = document.getElementById("adm-inv-search");
    if (invSearch) {
      invSearch.oninput = (e) => {
        const pos = e.target.selectionStart;
        ui.invSearch = e.target.value;
        render();
        const next = document.getElementById("adm-inv-search");
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      };
    }

    // Product actions
    root.querySelectorAll("[data-open-product]").forEach((el) => {
      el.onclick = () => {
        const id = el.dataset.openProduct;
        ui.modal = { type: "product", data: id === "new" ? null : Store.getProductById(id) };
        render();
      };
    });
    root.querySelectorAll("[data-action='toggle-active']").forEach((el) => {
      el.onclick = () => { Store.toggleProductActive(el.dataset.id); window.showToast("อัปเดตสถานะการขายแล้ว", "success"); };
    });
    root.querySelectorAll("[data-action='delete-product']").forEach((el) => {
      el.onclick = () => { if (confirm("ยืนยันการลบสินค้านี้?")) { Store.deleteProduct(el.dataset.id); window.showToast("ลบสินค้าแล้ว", "info"); } };
    });
    root.querySelectorAll("[data-action='quick-add-cat']").forEach((el) => {
      el.onclick = () => { const n = prompt("ชื่อหมวดหมู่ใหม่:"); if (n) { Store.addCategory(n); window.showToast("เพิ่มหมวดหมู่แล้ว", "success"); } };
    });
    root.querySelectorAll("[data-action='quick-add-brand']").forEach((el) => {
      el.onclick = () => { const n = prompt("ชื่อยี่ห้อใหม่:"); if (n) { Store.addBrand(n); window.showToast("เพิ่มยี่ห้อแล้ว", "success"); } };
    });

    // Open modals
    root.querySelectorAll("[data-open-stock]").forEach((el) => {
      el.onclick = () => { ui.modal = { type: "stock", data: el.dataset.openStock }; render(); };
    });
    root.querySelectorAll("[data-open-order]").forEach((el) => {
      el.onclick = () => { ui.modal = { type: "order", data: el.dataset.openOrder }; render(); };
    });
    root.querySelectorAll("[data-order-filter]").forEach((el) => {
      el.onclick = () => { ui.orderFilter = el.dataset.orderFilter; render(); };
    });
    root.querySelectorAll("[data-open-promo]").forEach((el) => {
      el.onclick = () => { ui.modal = { type: "promo", data: null }; render(); };
    });
    root.querySelectorAll("[data-action='toggle-promo']").forEach((el) => {
      el.onclick = () => { Store.togglePromotion(el.dataset.id); window.showToast("อัปเดตสถานะโปรโมชั่นแล้ว", "success"); };
    });
    root.querySelectorAll("[data-open-points]").forEach((el) => {
      el.onclick = () => { ui.modal = { type: "points", data: el.dataset.openPoints }; render(); };
    });
    root.querySelectorAll("[data-open-article]").forEach((el) => {
      el.onclick = () => { ui.modal = { type: "article", data: null }; render(); };
    });

    // Modal form submissions
    const prodForm = document.getElementById("modal-product-form");
    if (prodForm) {
      prodForm.onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(prodForm);
        try {
          Store.saveProduct({
            id: ui.modal.data?.id,
            sku: fd.get("sku"),
            barcode: fd.get("barcode"),
            name: fd.get("name"),
            categoryId: fd.get("categoryId"),
            brand: fd.get("brand"),
            price: fd.get("price"),
            compareAtPrice: fd.get("compareAtPrice"),
            stock: fd.get("stock"),
            description: fd.get("description")
          });
          ui.modal = null;
          window.showToast("บันทึกสินค้าเรียบร้อย (ซิงก์ไปหน้าบ้านแล้ว)", "success");
        } catch (err) { window.showToast(err.message, "error"); }
      };
    }

    const stockForm = document.getElementById("modal-stock-form");
    if (stockForm) {
      stockForm.onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(stockForm);
        try {
          Store.adjustStock(ui.modal.data, fd.get("mode"), fd.get("qty"), fd.get("note"));
          ui.modal = null;
          window.showToast("ปรับปรุงสต็อกเรียบร้อย", "success");
        } catch (err) { window.showToast(err.message, "error"); }
      };
    }

    const orderForm = document.getElementById("modal-order-form");
    if (orderForm) {
      orderForm.onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(orderForm);
        Store.updateOrderStatus(ui.modal.data, {
          status: fd.get("status"),
          paymentStatus: fd.get("paymentStatus"),
          trackingNumber: fd.get("trackingNumber"),
          restockOnCancel: fd.get("restockOnCancel") === "on"
        });
        ui.modal = null;
        window.showToast("อัปเดตสถานะคำสั่งซื้อแล้ว", "success");
      };
    }

    const promoForm = document.getElementById("modal-promo-form");
    if (promoForm) {
      promoForm.onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(promoForm);
        Store.savePromotion({
          name: fd.get("name"),
          code: fd.get("code"),
          type: fd.get("type"),
          value: Number(fd.get("value")),
          minSpend: Number(fd.get("minSpend")) || 0,
          startDate: fd.get("startDate"),
          endDate: fd.get("endDate"),
          pickupOnly: fd.get("pickupOnly") === "on"
        });
        ui.modal = null;
        window.showToast("สร้างโปรโมชั่นสำเร็จ", "success");
      };
    }

    const ptsForm = document.getElementById("modal-points-form");
    if (ptsForm) {
      ptsForm.onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(ptsForm);
        Store.adjustCustomerPoints(ui.modal.data, fd.get("delta"), fd.get("note"));
        ui.modal = null;
        window.showToast("อัปเดตคะแนนสะสมแล้ว", "success");
      };
    }

    const artForm = document.getElementById("modal-article-form");
    if (artForm) {
      artForm.onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(artForm);
        Store.saveArticle({
          title: fd.get("title"),
          category: fd.get("category"),
          excerpt: fd.get("excerpt"),
          content: fd.get("content"),
          metaTitle: fd.get("metaTitle") || fd.get("title"),
          metaDescription: fd.get("metaDescription") || fd.get("excerpt")
        });
        ui.modal = null;
        window.showToast("เผยแพร่บทความแล้ว (แสดงบนหน้าบ้านทันที)", "success");
      };
    }

    // Import Center events
    const loadSampleBtn = root.querySelector("[data-action='load-sample-excel']");
    if (loadSampleBtn) {
      loadSampleBtn.onclick = () => {
        ui.importState.fileName = "legacy_bike_parts_2026.xlsx (Sample)";
        ui.importState.headers = ["รหัสสินค้า", "ชื่อสินค้า", "ยี่ห้อ", "ราคา", "จำนวนสต็อก", "Barcode"];
        ui.importState.rawRows = [
          { "รหัสสินค้า": "PIR-PZERO-28", "ชื่อสินค้า": "Pirelli P ZERO Race TLR 700x28c", "ยี่ห้อ": "Pirelli", "ราคา": 2590, "จำนวนสต็อก": 12, "Barcode": "" },
          { "รหัสสินค้า": "CS-OSPW-R8100", "ชื่อสินค้า": "CeramicSpeed OSPW System for Shimano 12s", "ยี่ห้อ": "CeramicSpeed", "ราคา": 18900, "จำนวนสต็อก": 3, "Barcode": "" },
          { "รหัสสินค้า": "SHM-CN-M8100", "ชื่อสินค้า": "Shimano XT / Ultegra CN-M8100 12-Speed Chain (116L)", "ยี่ห้อ": "Shimano", "ราคา": 1190, "จำนวนสต็อก": 15, "Barcode": "4550170446253" },
          { "รหัสสินค้า": "BAD-ROW-01", "ชื่อสินค้า": "สินค้าทดสอบราคาติดลบ", "ยี่ห้อ": "Test", "ราคา": -50, "จำนวนสต็อก": 2, "Barcode": "" }
        ];
        ui.importState.step = 2;
        buildValidatedRows();
        render();
      };
    }

    const fileInput = document.getElementById("import-file-input");
    if (fileInput) {
      fileInput.onchange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          try {
            let rows = [];
            if (window.XLSX && (file.name.endsWith(".xlsx") || file.name.endsWith(".xls"))) {
              const wb = window.XLSX.read(ev.target.result, { type: "array" });
              rows = window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: "" });
            } else {
              const text = new TextDecoder().decode(ev.target.result);
              const lines = text.trim().split(/\r?\n/);
              const hdrs = lines[0].split(",").map((s) => s.trim());
              rows = lines.slice(1).map((l) => {
                const cols = l.split(",");
                const obj = {};
                hdrs.forEach((h, i) => (obj[h] = (cols[i] || "").trim()));
                return obj;
              });
            }
            if (!rows.length) throw new Error("ไม่พบข้อมูลในไฟล์");
            ui.importState.fileName = file.name;
            ui.importState.headers = Object.keys(rows[0]);
            ui.importState.rawRows = rows;
            ui.importState.step = 2;
            buildValidatedRows();
            render();
          } catch (err) {
            window.showToast("อ่านไฟล์ไม่สำเร็จ: " + err.message, "error");
          }
        };
        reader.readAsArrayBuffer(file);
      };
    }

    root.querySelectorAll("[data-map-field]").forEach((sel) => {
      sel.onchange = () => {
        ui.importState.mapping[sel.dataset.mapField] = sel.value;
        buildValidatedRows();
      };
    });

    root.querySelectorAll("[data-dup-action]").forEach((sel) => {
      sel.onchange = () => {
        ui.importState.validatedRows[Number(sel.dataset.dupAction)].action = sel.value;
      };
    });

    const imgInput = document.getElementById("import-images-input");
    if (imgInput) {
      imgInput.onchange = async (e) => {
        const files = Array.from(e.target.files || []);
        for (const f of files) {
          const skuKey = f.name.replace(/\.[^.]+$/, "").toUpperCase();
          try {
            ui.importState.imageMap[skuKey] = await compressImageToDataUrl(f, 640, 0.72);
          } catch (err) {
            window.showToast(err.message, "error");
          }
        }
        buildValidatedRows();
        render();
      };
    }

    root.querySelectorAll("[data-import-step]").forEach((btn) => {
      btn.onclick = () => {
        ui.importState.step = Number(btn.dataset.importStep);
        if (ui.importState.step >= 4) buildValidatedRows();
        render();
      };
    });

    const commitBtn = root.querySelector("[data-action='commit-import']");
    if (commitBtn) {
      commitBtn.onclick = () => {
        const valid = ui.importState.validatedRows.filter((r) => r.errors.length === 0);
        ui.importState.report = Store.commitBulkImport(valid);
        ui.importState.step = 9;
        window.showToast("นำเข้าสินค้าสำเร็จ!", "success");
        render();
      };
    }

    const resetImpBtn = root.querySelector("[data-action='reset-import']");
    if (resetImpBtn) {
      resetImpBtn.onclick = () => {
        ui.importState = { step: 1, fileName: "", rawRows: [], headers: [], mapping: ui.importState.mapping, validatedRows: [], imageMap: {}, report: null };
        render();
      };
    }

    // Stock-In Scanner events
    const scanForm = document.getElementById("stockin-scan-form");
    if (scanForm) {
      scanForm.onsubmit = (e) => {
        e.preventDefault();
        const inp = document.getElementById("scan-code-input");
        if (inp) {
          const val = inp.value;
          inp.value = "";
          handleScanInput(val);
        }
      };
    }
    root.querySelectorAll("[data-scan-mult]").forEach((btn) => {
      btn.onclick = () => { ui.scanState.multiplier = Number(btn.dataset.scanMult); render(); };
    });
    root.querySelectorAll("[data-demo-scan]").forEach((btn) => {
      btn.onclick = () => handleScanInput(btn.dataset.demoScan);
    });
    const manualPackForm = document.getElementById("manual-pack-form");
    if (manualPackForm) {
      manualPackForm.onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(manualPackForm);
        const p = Store.getProductById(fd.get("productId"));
        const scanCount = Math.max(1, Number(fd.get("scanCount")) || 1);
        const packQty = Math.max(1, Number(fd.get("packQty")) || 1);
        if (p) {
          addDraftItem(p, packQty > 1 ? `กล่อง/มัด (${packQty} ชิ้น)` : "ชิ้น (ปลีก)", packQty, scanCount, p.sku);
          window.showToast(`เพิ่ม ${p.sku} +${scanCount * packQty} ชิ้น ลงบิลรับเข้าแล้ว`, "success");
          render();
        }
      };
    }
    const refNoteInp = document.getElementById("scan-ref-note");
    if (refNoteInp) refNoteInp.oninput = (e) => { ui.scanState.refNote = e.target.value; };
    root.querySelectorAll("[data-draft-inc]").forEach((btn) => {
      btn.onclick = () => { ui.scanState.draft[Number(btn.dataset.draftInc)].scanCount++; render(); };
    });
    root.querySelectorAll("[data-draft-dec]").forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.draftDec);
        if (ui.scanState.draft[idx].scanCount > 1) ui.scanState.draft[idx].scanCount--;
        else ui.scanState.draft.splice(idx, 1);
        render();
      };
    });
    root.querySelectorAll("[data-draft-del]").forEach((btn) => {
      btn.onclick = () => { ui.scanState.draft.splice(Number(btn.dataset.draftDel), 1); render(); };
    });
    const commitStockInBtn = root.querySelector("[data-action='commit-stockin']");
    if (commitStockInBtn) {
      commitStockInBtn.onclick = () => {
        try {
          const res = Store.commitStockInBatch(ui.scanState.draft, ui.scanState.refNote);
          ui.scanState.draft = [];
          ui.scanState.refNote = "";
          window.showToast(`รับสินค้าเข้าสต็อกสำเร็จ รวม +${res.totalUnits} ชิ้น (${res.itemCount} รายการ)`, "success");
          render();
        } catch (err) {
          window.showToast(err.message, "error");
        }
      };
    }
    const bindForm = document.getElementById("modal-bind-barcode-form");
    if (bindForm) {
      bindForm.onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(bindForm);
        try {
          const p = Store.bindPackBarcode(fd.get("productId"), {
            code: ui.modal.data.code,
            unitName: fd.get("unitName"),
            packQty: Number(fd.get("packQty")) || 1
          });
          addDraftItem(p, fd.get("unitName"), Number(fd.get("packQty")) || 1, ui.modal.data.count || 1, ui.modal.data.code);
          ui.modal = null;
          window.showToast(`ผูกบาร์โค้ดกล่องกับ ${p.sku} และเพิ่มลงบิลรับเข้าแล้ว`, "success");
          render();
        } catch (err) {
          window.showToast(err.message, "error");
        }
      };
    }
  }

  Store.adapter.onAuthError = (err) => {
    ui.adminAuth.offline = false;
    ui.adminAuth.checked = true;
    ui.adminAuth.configured = err?.code !== "ADMIN_PIN_NOT_SET";
    ui.adminAuth.authenticated = false;
    ui.adminAuth.showLogin = ui.adminAuth.configured;
    ui.adminAuth.error = err?.error || "กรุณาเข้าสู่ระบบแอดมินก่อนบันทึกข้อมูลขึ้น D1";
    window.showToast(ui.adminAuth.error, "error");
    render();
  };

  Store.subscribe(render);
  window.AdminApp = { render, setTab };
  document.addEventListener("DOMContentLoaded", async () => {
    render();
    const sess = await Store.adapter.checkAdminSession();
    ui.adminAuth.checked = true;
    ui.adminAuth.offline = Boolean(sess.offline);
    ui.adminAuth.configured = sess.configured !== false;
    ui.adminAuth.authenticated = Boolean(sess.authenticated);
    render();
  });
})();
