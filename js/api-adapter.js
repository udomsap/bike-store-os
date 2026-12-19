/**
 * BIKE STORE OS — Hybrid Persistence Adapter
 * - Instant optimistic reads/writes via localStorage (works offline & across tabs).
 * - Separates local-only cart/session state from shared D1 store mutations.
 * - Admin mutations authenticate via X-Admin-Token (ADMIN_PIN); public storefront uses /orders & /customers.
 */

class LocalStorageAdapter {
  constructor(storageKey = "bike_store_os_v1") {
    this.storageKey = storageKey;
    this.adminTokenKey = "bike_store_admin_token";
    this.remoteEnabled = typeof window !== "undefined" && /^https?:/.test(window.location?.protocol || "");
    this.remoteConnected = false;
    this.remoteHasData = false;
    this.adminToken = typeof localStorage !== "undefined" ? (localStorage.getItem(this.adminTokenKey) || "") : "";
    this.onAuthError = null;
  }

  load(defaultData) {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) {
        const cloned = JSON.parse(JSON.stringify(defaultData));
        this.saveLocal(cloned);
        return cloned;
      }
      return JSON.parse(raw);
    } catch (err) {
      console.warn("[BIKE STORE OS] Failed to load state, resetting to mock data:", err);
      return JSON.parse(JSON.stringify(defaultData));
    }
  }

  saveLocal(state) {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(state));
    } catch (err) {
      console.error("[BIKE STORE OS] Failed to persist local state:", err);
    }
  }

  buildRemoteStatePayload(state) {
    // Never send browser-local cart or customer UI session to shared D1
    const { cart, currentCustomerId, ...sharedState } = state || {};
    return sharedState;
  }

  setAdminToken(token) {
    this.adminToken = token || "";
    try {
      if (this.adminToken) localStorage.setItem(this.adminTokenKey, this.adminToken);
      else localStorage.removeItem(this.adminTokenKey);
    } catch (_) {}
  }

  async checkAdminSession() {
    if (!this.remoteEnabled || typeof fetch !== "function") {
      return { ok: true, authenticated: true, configured: true, offline: true };
    }
    try {
      const res = await fetch("/api/v1/admin/session", {
        headers: this.adminToken ? { "X-Admin-Token": this.adminToken } : {},
        cache: "no-store"
      });
      if (!res.ok) return { ok: false, authenticated: false, configured: true };
      const data = await res.json();
      if (!data.authenticated && this.adminToken) this.setAdminToken("");
      return data;
    } catch (_) {
      return { ok: true, authenticated: true, configured: true, offline: true };
    }
  }

  async adminLogin(pin) {
    const res = await fetch("/api/v1/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      const err = new Error(data.error || "เข้าสู่ระบบไม่สำเร็จ");
      err.code = data.code;
      err.status = res.status;
      throw err;
    }
    this.setAdminToken(data.token);
    return data;
  }

  save(state) {
    this.saveLocal(state);
    if (this.remoteEnabled && this.remoteConnected && typeof fetch === "function") {
      const headers = { "Content-Type": "application/json" };
      if (this.adminToken) headers["X-Admin-Token"] = this.adminToken;
      fetch("/api/v1/state", {
        method: "PUT",
        headers,
        body: JSON.stringify(this.buildRemoteStatePayload(state))
      })
        .then(async (res) => {
          if (res.status === 401 || res.status === 503) {
            let errData = {};
            try { errData = await res.json(); } catch (_) {}
            if (res.status === 401) this.setAdminToken("");
            if (typeof this.onAuthError === "function") {
              this.onAuthError({ status: res.status, ...errData });
            }
          } else if (res.ok) {
            this.remoteHasData = true;
          }
        })
        .catch((err) => console.warn("[BIKE STORE OS] Remote D1 sync failed:", err));
    }
  }

  async submitOrder(orderPayload) {
    if (!this.remoteEnabled || !this.remoteConnected || typeof fetch !== "function") {
      return null;
    }
    const res = await fetch("/api/v1/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(orderPayload)
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || "ไม่สามารถบันทึกคำสั่งซื้อได้");
    }
    return data;
  }

  async syncCustomer(action, payload) {
    if (!this.remoteEnabled || !this.remoteConnected || typeof fetch !== "function") {
      return null;
    }
    const res = await fetch("/api/v1/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...payload })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || "ไม่สามารถบันทึกข้อมูลสมาชิกได้");
    }
    return data;
  }

  async hydrateRemote(currentState, onHydrated) {
    if (!this.remoteEnabled || typeof fetch !== "function") return;
    try {
      const res = await fetch("/api/v1/state", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (!data.ok) return;
      this.remoteConnected = true;
      if (data.state) {
        this.remoteHasData = true;
        // Preserve browser-local cart and currentCustomerId
        const merged = {
          ...data.state,
          cart: Array.isArray(currentState?.cart) ? currentState.cart : [],
          currentCustomerId: currentState?.currentCustomerId !== undefined
            ? currentState.currentCustomerId
            : (data.state.customers?.[0]?.id || null)
        };
        this.saveLocal(merged);
        if (typeof onHydrated === "function") onHydrated(merged);
      }
    } catch (_) {
      // Running locally without Cloudflare Functions — stay on localStorage seamlessly
    }
  }

  reset(defaultData) {
    const cloned = JSON.parse(JSON.stringify(defaultData));
    this.save(cloned);
    return cloned;
  }
}

window.BikeStoreAdapters = {
  LocalStorageAdapter
};
