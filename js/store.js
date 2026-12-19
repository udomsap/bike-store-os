/**
 * BIKE STORE OS — Shared Business Logic & Reactive Store
 * Both Customer Storefront and Admin Dashboard use this exact engine.
 * Any mutation persists to localStorage and broadcasts to open tabs.
 */

class BikeStoreEngine {
  constructor(adapter, mockData) {
    this.adapter = adapter;
    this.mockData = mockData;
    this.state = this.adapter.load(mockData);
    this.listeners = new Set();

    // Ensure session fields exist
    if (!this.state.cart) this.state.cart = [];
    if (this.state.currentCustomerId === undefined) {
      this.state.currentCustomerId = this.state.customers[0]?.id || null;
    }

    // Cross-tab live sync (Admin <-> Storefront)
    window.addEventListener("storage", (e) => {
      if (e.key === this.adapter.storageKey && e.newValue) {
        this.state = JSON.parse(e.newValue);
        this.notify();
      }
    });

    // Hydrate from Cloudflare D1 if hosted on Cloudflare Pages
    if (typeof this.adapter.hydrateRemote === "function") {
      this.adapter.hydrateRemote(this.state, (remoteState) => {
        this.state = remoteState;
        if (!this.state.cart) this.state.cart = [];
        this.notify();
      });
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    this.listeners.forEach((fn) => fn(this.state));
  }

  commitLocal() {
    this.adapter.saveLocal(this.state);
    this.notify();
  }

  commit() {
    this.adapter.save(this.state);
    this.notify();
  }

  resetDemoData() {
    this.state = this.adapter.reset(this.mockData);
    this.state.cart = [];
    this.state.currentCustomerId = this.state.customers[0]?.id || null;
    this.commit();
  }

  /* =========================================================
     HELPERS & FORMATTING
     ========================================================= */
  formatTHB(num) {
    return "฿" + Number(num || 0).toLocaleString("th-TH");
  }

  slugify(text) {
    return String(text || "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9ก-๙\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-");
  }

  getCategoryName(catId) {
    return this.state.categories.find((c) => c.id === catId)?.name || "ทั่วไป";
  }

  getProductById(id) {
    return this.state.products.find((p) => p.id === id);
  }

  getProductBySkuOrBarcode(query) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return null;
    return this.state.products.find(
      (p) =>
        p.sku.toLowerCase() === q ||
        (p.barcode && p.barcode.toLowerCase() === q)
    );
  }

  /* =========================================================
     PRODUCTS (Admin CRUD -> Immediate Storefront Sync)
     ========================================================= */
  saveProduct(payload) {
    const isEdit = Boolean(payload.id);
    const skuClean = String(payload.sku || "").trim().toUpperCase();
    if (!skuClean) throw new Error("กรุณาระบุรหัสสินค้า (SKU)");

    const duplicateSku = this.state.products.find(
      (p) => p.sku.toUpperCase() === skuClean && p.id !== payload.id
    );
    if (duplicateSku) throw new Error(`รหัสสินค้า ${skuClean} ซ้ำกับสินค้าที่มีอยู่แล้ว`);

    // Ensure brand exists in brands list
    const brandClean = String(payload.brand || "อื่นๆ").trim();
    if (brandClean && !this.state.brands.includes(brandClean)) {
      this.state.brands.push(brandClean);
    }

    if (isEdit) {
      const idx = this.state.products.findIndex((p) => p.id === payload.id);
      if (idx === -1) throw new Error("ไม่พบสินค้าที่ต้องการแก้ไข");
      const prev = this.state.products[idx];
      this.state.products[idx] = {
        ...prev,
        ...payload,
        sku: skuClean,
        barcode: String(payload.barcode || "").trim(), // Never auto-generate fake barcode
        brand: brandClean,
        price: Number(payload.price) || 0,
        compareAtPrice: Number(payload.compareAtPrice) || 0,
        stock: Number(payload.stock) || 0,
        lowStockThreshold: Number(payload.lowStockThreshold) || 3,
        slug: payload.slug || this.slugify(payload.name)
      };
      this.commit();
      return this.state.products[idx];
    } else {
      const newProduct = {
        id: "prd-" + Date.now().toString(36),
        sku: skuClean,
        barcode: String(payload.barcode || "").trim(), // Optional — empty string allowed
        name: String(payload.name || "").trim(),
        slug: payload.slug || this.slugify(payload.name),
        brand: brandClean,
        categoryId: payload.categoryId || this.state.categories[0]?.id,
        price: Number(payload.price) || 0,
        compareAtPrice: Number(payload.compareAtPrice) || 0,
        stock: Number(payload.stock) || 0,
        lowStockThreshold: Number(payload.lowStockThreshold) || 3,
        active: payload.active !== false,
        featured: Boolean(payload.featured),
        bestseller: Boolean(payload.bestseller),
        isNew: payload.isNew !== false,
        soldCount: 0,
        image: payload.image || "",
        imageTone: payload.imageTone || "#1e293b",
        description: payload.description || "",
        specs: payload.specs || {},
        seo: payload.seo || {
          metaTitle: payload.name,
          metaDescription: payload.description?.slice(0, 150) || ""
        },
        createdAt: new Date().toISOString()
      };
      this.state.products.unshift(newProduct);
      if (newProduct.stock > 0) {
        this.recordStockMovement(newProduct, "in", newProduct.stock, "เพิ่มสินค้าใหม่เข้าระบบ");
      }
      this.commit();
      return newProduct;
    }
  }

  toggleProductActive(productId) {
    const p = this.getProductById(productId);
    if (!p) return;
    p.active = !p.active;
    this.commit();
  }

  deleteProduct(productId) {
    this.state.products = this.state.products.filter((p) => p.id !== productId);
    this.state.cart = this.state.cart.filter((c) => c.productId !== productId);
    this.commit();
  }

  addCategory(name) {
    const clean = String(name || "").trim();
    if (!clean) return;
    const id = "cat-" + Date.now().toString(36);
    this.state.categories.push({ id, name: clean, slug: this.slugify(clean), icon: "📦" });
    this.commit();
  }

  addBrand(name) {
    const clean = String(name || "").trim();
    if (!clean || this.state.brands.includes(clean)) return;
    this.state.brands.push(clean);
    this.commit();
  }

  /* =========================================================
     INVENTORY MANAGEMENT & STOCK LEDGER
     ========================================================= */
  recordStockMovement(product, type, qtyDelta, note) {
    this.state.stockMovements.unshift({
      id: "mv-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      productId: product.id,
      sku: product.sku,
      productName: product.name,
      type, // "in" | "out" | "adjust" | "restock"
      qty: qtyDelta,
      balanceAfter: product.stock,
      note: note || "",
      createdAt: new Date().toISOString()
    });
  }

  adjustStock(productId, mode, qtyInput, note = "") {
    const product = this.getProductById(productId);
    if (!product) throw new Error("ไม่พบสินค้า");
    const amount = Number(qtyInput);
    if (isNaN(amount)) throw new Error("จำนวนไม่ถูกต้อง");

    let delta = 0;
    if (mode === "in") {
      delta = Math.abs(amount);
      product.stock += delta;
    } else if (mode === "out") {
      delta = -Math.abs(amount);
      if (product.stock + delta < 0) throw new Error("สต็อกคงเหลือไม่เพียงพอสำหรับการตัดสต็อก");
      product.stock += delta;
    } else if (mode === "adjust") {
      if (amount < 0) throw new Error("สต็อกคงเหลือต้องไม่ติดลบ");
      delta = amount - product.stock;
      product.stock = amount;
    }

    this.recordStockMovement(product, mode, delta, note || (mode === "in" ? "รับสินค้าเข้า" : mode === "out" ? "ตัดสต็อก" : "ปรับปรุงยอดสต็อก"));
    this.commit();
    return product;
  }

  /**
   * Resolve scanned barcode or SKU (supports unit barcode, pack/box barcodes, and SKU).
   * Never fabricates fake barcodes.
   */
  resolveScanCode(rawCode) {
    const q = String(rawCode || "").trim().toLowerCase();
    if (!q) return null;
    for (const p of this.state.products) {
      if (p.sku.toLowerCase() === q) {
        return { product: p, unitName: "ชิ้น (SKU)", packQty: 1, matchedCode: p.sku };
      }
      if (p.barcode && p.barcode.toLowerCase() === q) {
        return { product: p, unitName: "ชิ้น (ปลีก)", packQty: 1, matchedCode: p.barcode };
      }
      const packs = p.packBarcodes || [];
      const packMatch = packs.find((pk) => pk.code && pk.code.toLowerCase() === q);
      if (packMatch) {
        return {
          product: p,
          unitName: packMatch.unitName || `แพ็ก (${packMatch.packQty} ชิ้น)`,
          packQty: Number(packMatch.packQty) || 1,
          matchedCode: packMatch.code
        };
      }
    }
    return null;
  }

  bindPackBarcode(productId, { code, unitName, packQty }) {
    const product = this.getProductById(productId);
    if (!product) throw new Error("ไม่พบสินค้าที่ต้องการผูกบาร์โค้ด");
    const cleanCode = String(code || "").trim();
    if (!cleanCode) throw new Error("กรุณาระบุรหัสบาร์โค้ด");
    const qty = Math.max(1, Number(packQty) || 1);

    if (qty === 1 && !product.barcode) {
      product.barcode = cleanCode;
    } else {
      if (!product.packBarcodes) product.packBarcodes = [];
      const existing = product.packBarcodes.find((pk) => pk.code.toLowerCase() === cleanCode.toLowerCase());
      if (existing) {
        existing.unitName = unitName || `แพ็ก (${qty} ชิ้น)`;
        existing.packQty = qty;
      } else {
        product.packBarcodes.push({
          code: cleanCode,
          unitName: unitName || (qty === 1 ? "ชิ้น (ปลีก)" : `กล่อง/มัด (${qty} ชิ้น)`),
          packQty: qty
        });
      }
    }
    this.commit();
    return product;
  }

  commitStockInBatch(draftItems, refNote = "") {
    if (!draftItems || !draftItems.length) throw new Error("ไม่มีรายการสินค้ารอรับเข้า");
    let totalUnits = 0;
    for (const item of draftItems) {
      const p = this.getProductById(item.productId);
      if (!p) continue;
      const units = (Number(item.scanCount) || 1) * (Number(item.packQty) || 1);
      if (units <= 0) continue;
      p.stock += units;
      totalUnits += units;
      const desc = `สแกนรับเข้า ${item.scanCount} × ${item.unitName} (= ${units} ชิ้น)${refNote ? ` · ${refNote}` : ""}`;
      this.recordStockMovement(p, "in", units, desc);
    }
    this.commit();
    return { itemCount: draftItems.length, totalUnits };
  }

  /* =========================================================
     CART & PRICING ENGINE (Shared Discounts, Pickup, Points)
     ========================================================= */
  addToCart(productId, qty = 1) {
    const product = this.getProductById(productId);
    if (!product || !product.active) throw new Error("สินค้าไม่พร้อมจำหน่าย");
    if (product.stock <= 0) throw new Error("สินค้าหมดสต็อกชั่วคราว");

    const existing = this.state.cart.find((c) => c.productId === productId);
    const nextQty = (existing ? existing.qty : 0) + qty;
    if (nextQty > product.stock) {
      throw new Error(`สินค้าคงเหลือเพียง ${product.stock} ชิ้น`);
    }

    if (existing) {
      existing.qty = nextQty;
    } else {
      this.state.cart.push({ productId, qty });
    }
    this.commitLocal();
  }

  updateCartQty(productId, qty) {
    const product = this.getProductById(productId);
    if (qty <= 0) {
      this.removeFromCart(productId);
      return;
    }
    if (product && qty > product.stock) {
      throw new Error(`สินค้าคงเหลือเพียง ${product.stock} ชิ้น`);
    }
    const item = this.state.cart.find((c) => c.productId === productId);
    if (item) {
      item.qty = qty;
      this.commitLocal();
    }
  }

  removeFromCart(productId) {
    this.state.cart = this.state.cart.filter((c) => c.productId !== productId);
    this.commitLocal();
  }

  clearCart() {
    this.state.cart = [];
    this.commitLocal();
  }

  calculateCartTotals({ deliveryMethod = "shipping", couponCode = "", redeemPoints = 0 } = {}) {
    const lines = this.state.cart
      .map((c) => {
        const p = this.getProductById(c.productId);
        if (!p) return null;
        return { product: p, qty: c.qty, lineTotal: p.price * c.qty };
      })
      .filter(Boolean);

    const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
    const pickupDiscount =
      deliveryMethod === "pickup"
        ? Math.round(subtotal * this.state.shopInfo.pickupDiscountRate)
        : 0;

    // Coupon validation
    let couponDiscount = 0;
    let couponError = "";
    let appliedPromo = null;
    const code = String(couponCode || "").trim().toUpperCase();
    if (code) {
      const promo = this.state.promotions.find((pr) => pr.code.toUpperCase() === code && pr.active);
      if (!promo) {
        couponError = "ไม่พบโค้ดส่วนลดนี้หรือโปรโมชั่นหมดอายุแล้ว";
      } else if (promo.pickupOnly && deliveryMethod !== "pickup") {
        couponError = `โค้ด ${promo.code} ใช้ได้เฉพาะการรับสินค้าที่หน้าร้านเท่านั้น`;
      } else if (subtotal < promo.minSpend) {
        couponError = `ยอดสั่งซื้อขั้นต่ำ ${this.formatTHB(promo.minSpend)} สำหรับโค้ดนี้`;
      } else {
        appliedPromo = promo;
        couponDiscount =
          promo.type === "percent"
            ? Math.round((subtotal * promo.value) / 100)
            : Math.min(promo.value, subtotal);
      }
    }

    const shippingFee =
      deliveryMethod === "pickup" || subtotal === 0 || subtotal >= this.state.shopInfo.freeShippingThreshold
        ? 0
        : this.state.shopInfo.shippingFee;

    const customer = this.getCurrentCustomer();
    const maxPoints = customer ? Math.min(customer.points, Math.max(0, subtotal - pickupDiscount - couponDiscount)) : 0;
    const validPoints = Math.max(0, Math.min(Number(redeemPoints) || 0, maxPoints));
    const pointsDiscount = validPoints * this.state.shopInfo.bahtPerPoint;

    const total = Math.max(0, subtotal - pickupDiscount - couponDiscount - pointsDiscount + shippingFee);
    const pointsToEarn = Math.floor(total * this.state.shopInfo.pointsPerBaht);

    return {
      lines,
      subtotal,
      pickupDiscount,
      couponDiscount,
      couponError,
      appliedPromo,
      pointsUsed: validPoints,
      pointsDiscount,
      shippingFee,
      total,
      pointsToEarn
    };
  }

  /* =========================================================
     ORDERS (Customer Checkout -> Admin Order & Stock Sync)
     ========================================================= */
  placeOrder(orderInput) {
    const totals = this.calculateCartTotals({
      deliveryMethod: orderInput.deliveryMethod,
      couponCode: orderInput.couponCode,
      redeemPoints: orderInput.redeemPoints
    });

    if (totals.lines.length === 0) throw new Error("ตะกร้าสินค้าว่างเปล่า");

    // Verify stock availability
    for (const line of totals.lines) {
      if (line.product.stock < line.qty) {
        throw new Error(`สินค้า "${line.product.name}" คงเหลือไม่เพียงพอ (${line.product.stock} ชิ้น)`);
      }
    }

    const now = new Date();
    const datePart = now.toISOString().slice(0, 10).replace(/-/g, "");
    const seq = String(this.state.orders.length + 1).padStart(3, "0");
    const orderId = `BS-${datePart}-${seq}`;

    const customer = this.getCurrentCustomer();
    const order = {
      id: orderId,
      customerId: customer ? customer.id : null,
      customerName: orderInput.customerName,
      customerPhone: orderInput.customerPhone,
      customerEmail: orderInput.customerEmail || "",
      deliveryMethod: orderInput.deliveryMethod,
      shippingAddress:
        orderInput.deliveryMethod === "pickup"
          ? "รับสินค้าที่หน้าร้าน (พระราม 9)"
          : orderInput.shippingAddress,
      paymentMethod: orderInput.paymentMethod,
      paymentStatus: orderInput.paymentMethod === "credit_card" ? "paid" : "pending",
      status: "pending",
      items: totals.lines.map((l) => ({
        productId: l.product.id,
        sku: l.product.sku,
        name: l.product.name,
        price: l.product.price,
        qty: l.qty
      })),
      subtotal: totals.subtotal,
      discount: totals.couponDiscount,
      pickupDiscount: totals.pickupDiscount,
      pointsDiscount: totals.pointsDiscount,
      shippingFee: totals.shippingFee,
      total: totals.total,
      couponCode: totals.appliedPromo ? totals.appliedPromo.code : "",
      trackingNumber: "",
      createdAt: now.toISOString()
    };

    // Deduct stock + record ledger
    for (const line of totals.lines) {
      line.product.stock -= line.qty;
      line.product.soldCount = (line.product.soldCount || 0) + line.qty;
      this.recordStockMovement(line.product, "out", -line.qty, `คำสั่งซื้อ #${orderId}`);
    }

    // Update promo usage
    if (totals.appliedPromo) {
      totals.appliedPromo.usageCount = (totals.appliedPromo.usageCount || 0) + 1;
    }

    // Update customer points & spend
    if (customer) {
      if (totals.pointsUsed > 0) {
        customer.points -= totals.pointsUsed;
        customer.pointHistory.unshift({
          id: "ph-" + Date.now().toString(36) + "r",
          date: now.toISOString(),
          type: "redeem",
          points: -totals.pointsUsed,
          note: `ใช้คะแนนส่วนลดคำสั่งซื้อ #${orderId}`
        });
      }
      if (totals.pointsToEarn > 0) {
        customer.points += totals.pointsToEarn;
        customer.pointHistory.unshift({
          id: "ph-" + Date.now().toString(36) + "e",
          date: now.toISOString(),
          type: "earn",
          points: totals.pointsToEarn,
          note: `ได้รับคะแนนจากคำสั่งซื้อ #${orderId}`
        });
      }
      customer.totalSpent += order.total;
      customer.tier = this.computeTier(customer.totalSpent);
    }

    this.state.orders.unshift(order);
    this.state.cart = [];
    this.commitLocal();
    return order;
  }

  async placeOrderAsync(orderInput) {
    const totals = this.calculateCartTotals({
      deliveryMethod: orderInput.deliveryMethod,
      couponCode: orderInput.couponCode,
      redeemPoints: orderInput.redeemPoints
    });
    if (totals.lines.length === 0) throw new Error("ตะกร้าสินค้าว่างเปล่า");

    if (this.adapter.remoteEnabled && this.adapter.remoteConnected && typeof this.adapter.submitOrder === "function") {
      const customer = this.getCurrentCustomer();
      const remoteRes = await this.adapter.submitOrder({
        items: totals.lines.map((l) => ({ productId: l.product.id, qty: l.qty })),
        customerId: customer ? customer.id : null,
        customerName: orderInput.customerName,
        customerPhone: orderInput.customerPhone,
        customerEmail: orderInput.customerEmail || "",
        deliveryMethod: orderInput.deliveryMethod,
        shippingAddress: orderInput.shippingAddress || "",
        paymentMethod: orderInput.paymentMethod,
        couponCode: orderInput.couponCode || "",
        redeemPoints: orderInput.redeemPoints || 0
      });
      if (remoteRes && remoteRes.order) {
        const order = remoteRes.order;
        for (const item of order.items) {
          const p = this.getProductById(item.productId);
          if (p) {
            p.stock = Math.max(0, p.stock - item.qty);
            p.soldCount = (p.soldCount || 0) + item.qty;
          }
        }
        if (remoteRes.customer && customer) {
          Object.assign(customer, remoteRes.customer);
        }
        this.state.orders.unshift(order);
        this.state.cart = [];
        this.commitLocal();
        return order;
      }
    }
    return this.placeOrder(orderInput);
  }

  updateOrderStatus(orderId, { status, paymentStatus, trackingNumber, restockOnCancel = true }) {
    const order = this.state.orders.find((o) => o.id === orderId);
    if (!order) throw new Error("ไม่พบคำสั่งซื้อ");

    const wasCancelled = order.status === "cancelled";
    if (status) order.status = status;
    if (paymentStatus) order.paymentStatus = paymentStatus;
    if (trackingNumber !== undefined) order.trackingNumber = trackingNumber;

    // Restock items if transitioning to cancelled
    if (!wasCancelled && order.status === "cancelled" && restockOnCancel) {
      for (const item of order.items) {
        const p = this.getProductById(item.productId);
        if (p) {
          p.stock += item.qty;
          this.recordStockMovement(p, "restock", item.qty, `คืนสต็อกจากการยกเลิกคำสั่งซื้อ #${order.id}`);
        }
      }
    }

    this.commit();
    return order;
  }

  /* =========================================================
     CUSTOMERS & MEMBERSHIP
     ========================================================= */
  computeTier(totalSpent) {
    if (totalSpent >= 100000) return "Platinum";
    if (totalSpent >= 40000) return "Gold";
    if (totalSpent >= 15000) return "Silver";
    return "Member";
  }

  getCurrentCustomer() {
    if (!this.state.currentCustomerId) return null;
    return this.state.customers.find((c) => c.id === this.state.currentCustomerId) || null;
  }

  loginCustomer(email) {
    const c = this.state.customers.find((x) => x.email.toLowerCase() === String(email).trim().toLowerCase());
    if (!c) throw new Error("ไม่พบบัญชีอีเมลนี้ในระบบ");
    this.state.currentCustomerId = c.id;
    this.commitLocal();
    return c;
  }

  logoutCustomer() {
    this.state.currentCustomerId = null;
    this.commitLocal();
  }

  registerCustomer({ name, email, phone, address }) {
    if (this.state.customers.some((c) => c.email.toLowerCase() === email.toLowerCase())) {
      throw new Error("อีเมลนี้ถูกใช้งานแล้ว");
    }
    const newCust = {
      id: "cust-" + Date.now().toString(36),
      name,
      email,
      phone,
      address: address || "",
      tier: "Member",
      points: 100, // Welcome bonus
      totalSpent: 0,
      joinedAt: new Date().toISOString(),
      pointHistory: [
        { id: "ph-welcome", date: new Date().toISOString(), type: "earn", points: 100, note: "โบนัสสมัครสมาชิกใหม่" }
      ]
    };
    this.state.customers.unshift(newCust);
    this.state.currentCustomerId = newCust.id;
    this.commitLocal();
    return newCust;
  }

  async registerCustomerAsync({ name, email, phone, address }) {
    if (this.adapter.remoteEnabled && this.adapter.remoteConnected && typeof this.adapter.syncCustomer === "function") {
      const res = await this.adapter.syncCustomer("register", { name, email, phone, address });
      if (res && res.customer) {
        this.state.customers.unshift(res.customer);
        this.state.currentCustomerId = res.customer.id;
        this.commitLocal();
        return res.customer;
      }
    }
    return this.registerCustomer({ name, email, phone, address });
  }

  updateCustomerProfile(customerId, updates) {
    const c = this.state.customers.find((x) => x.id === customerId);
    if (!c) return;
    Object.assign(c, updates);
    this.commitLocal();
  }

  async updateCustomerProfileAsync(customerId, updates) {
    if (this.adapter.remoteEnabled && this.adapter.remoteConnected && typeof this.adapter.syncCustomer === "function") {
      const res = await this.adapter.syncCustomer("update", { id: customerId, ...updates });
      if (res && res.customer) {
        const c = this.state.customers.find((x) => x.id === customerId);
        if (c) Object.assign(c, res.customer);
        this.commitLocal();
        return;
      }
    }
    this.updateCustomerProfile(customerId, updates);
  }

  adjustCustomerPoints(customerId, pointsDelta, note) {
    const c = this.state.customers.find((x) => x.id === customerId);
    if (!c) return;
    const delta = Number(pointsDelta) || 0;
    c.points = Math.max(0, c.points + delta);
    c.pointHistory.unshift({
      id: "ph-" + Date.now().toString(36),
      date: new Date().toISOString(),
      type: delta >= 0 ? "earn" : "redeem",
      points: delta,
      note: note || "ปรับคะแนนโดยแอดมิน"
    });
    this.commit();
  }

  /* =========================================================
     PROMOTIONS & CONTENT / SEO
     ========================================================= */
  savePromotion(promo) {
    const code = String(promo.code || "").trim().toUpperCase();
    if (!code) throw new Error("กรุณาระบุ Coupon Code");
    if (promo.id) {
      const idx = this.state.promotions.findIndex((p) => p.id === promo.id);
      if (idx !== -1) this.state.promotions[idx] = { ...this.state.promotions[idx], ...promo, code };
    } else {
      this.state.promotions.unshift({
        id: "promo-" + Date.now().toString(36),
        ...promo,
        code,
        usageCount: 0,
        active: true
      });
    }
    this.commit();
  }

  togglePromotion(id) {
    const p = this.state.promotions.find((x) => x.id === id);
    if (p) {
      p.active = !p.active;
      this.commit();
    }
  }

  saveBanner(banner) {
    if (banner.id) {
      const idx = this.state.banners.findIndex((b) => b.id === banner.id);
      if (idx !== -1) this.state.banners[idx] = { ...this.state.banners[idx], ...banner };
    } else {
      this.state.banners.unshift({ id: "bn-" + Date.now().toString(36), active: true, ...banner });
    }
    this.commit();
  }

  saveArticle(article) {
    if (article.id) {
      const idx = this.state.articles.findIndex((a) => a.id === article.id);
      if (idx !== -1) this.state.articles[idx] = { ...this.state.articles[idx], ...article };
    } else {
      this.state.articles.unshift({
        id: "art-" + Date.now().toString(36),
        date: new Date().toISOString().slice(0, 10),
        slug: article.slug || this.slugify(article.title),
        published: true,
        ...article
      });
    }
    this.commit();
  }

  generateSitemapXml(baseUrl = "https://velocraftbike.co.th") {
    const urls = [
      `${baseUrl}/`,
      `${baseUrl}/catalog`,
      `${baseUrl}/about`,
      `${baseUrl}/contact`,
      ...this.state.products.filter((p) => p.active).map((p) => `${baseUrl}/product/${p.slug}`),
      ...this.state.articles.filter((a) => a.published).map((a) => `${baseUrl}/blog/${a.slug}`)
    ];
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${u}</loc></url>`)
      .join("\n")}\n</urlset>`;
  }

  generateProductJsonLd(product) {
    return JSON.stringify(
      {
        "@context": "https://schema.org/",
        "@type": "Product",
        name: product.name,
        sku: product.sku,
        ...(product.barcode ? { gtin13: product.barcode } : {}),
        brand: { "@type": "Brand", name: product.brand },
        description: product.description,
        offers: {
          "@type": "Offer",
          priceCurrency: "THB",
          price: product.price,
          availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock"
        }
      },
      null,
      2
    );
  }

  /* =========================================================
     IMPORT CENTER (Bulk Import with Validation — No Fake Barcodes)
     ========================================================= */
  commitBulkImport(validRows) {
    const report = { created: 0, updated: 0, skipped: 0, errors: [] };
    for (const row of validRows) {
      try {
        const existing = this.state.products.find(
          (p) => p.sku.toUpperCase() === row.sku.toUpperCase()
        );
        if (existing) {
          if (row.action === "update") {
            existing.name = row.name;
            existing.brand = row.brand;
            existing.price = Number(row.price);
            existing.stock = Number(row.stock);
            if (row.imageDataUrl) existing.image = row.imageDataUrl;
            this.recordStockMovement(existing, "adjust", 0, "อัปเดตข้อมูลจาก Import Center");
            report.updated++;
          } else {
            report.skipped++;
          }
        } else {
          const newP = {
            id: "prd-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
            sku: row.sku.toUpperCase(),
            barcode: row.barcode ? String(row.barcode).trim() : "", // NEVER fabricate barcode
            name: row.name,
            slug: this.slugify(row.name),
            brand: row.brand || "อื่นๆ",
            categoryId: row.categoryId || this.state.categories[0]?.id,
            price: Number(row.price),
            compareAtPrice: 0,
            stock: Number(row.stock),
            lowStockThreshold: 3,
            active: true,
            featured: false,
            bestseller: false,
            isNew: true,
            soldCount: 0,
            image: row.imageDataUrl || "",
            imageTone: "#1e293b",
            description: `นำเข้าจาก Excel — ${row.name} (${row.brand})`,
            specs: { SKU: row.sku.toUpperCase(), Brand: row.brand },
            seo: { metaTitle: row.name, metaDescription: row.name },
            createdAt: new Date().toISOString()
          };
          if (newP.brand && !this.state.brands.includes(newP.brand)) {
            this.state.brands.push(newP.brand);
          }
          this.state.products.unshift(newP);
          if (newP.stock > 0) {
            this.recordStockMovement(newP, "in", newP.stock, "นำเข้าสินค้าใหม่จาก Excel");
          }
          report.created++;
        }
      } catch (e) {
        report.errors.push(`${row.sku}: ${e.message}`);
      }
    }
    this.commit();
    return report;
  }
}

window.BikeStore = new BikeStoreEngine(
  new window.BikeStoreAdapters.LocalStorageAdapter("bike_store_os_v1"),
  window.BIKE_STORE_MOCK
);

// Shared Toast Utility
window.showToast = function (message, type = "info") {
  let container = document.querySelector(".toast-container");
  if (!container) {
    container = document.createElement("div");
    container.className = "toast-container";
    document.body.appendChild(container);
  }
  const el = document.createElement("div");
  el.className = `toast toast-${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateY(8px)";
    el.style.transition = "200ms ease";
    setTimeout(() => el.remove(), 220);
  }, 3000);
};
