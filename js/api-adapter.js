/**
 * BIKE STORE OS — Hybrid Persistence Adapter
 * - Instant optimistic reads/writes via localStorage (works offline & across tabs).
 * - Automatic live sync with Cloudflare Pages Functions + D1 (/api/v1/state) when hosted.
 */

class LocalStorageAdapter {
  constructor(storageKey = "bike_store_os_v1") {
    this.storageKey = storageKey;
    this.remoteEnabled = typeof window !== "undefined" && /^https?:/.test(window.location?.protocol || "");
    this.remoteConnected = false;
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

  save(state) {
    this.saveLocal(state);
    if (this.remoteEnabled && this.remoteConnected && typeof fetch === "function") {
      fetch("/api/v1/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state)
      }).catch((err) => console.warn("[BIKE STORE OS] Remote D1 sync failed:", err));
    }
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
        this.saveLocal(data.state);
        if (typeof onHydrated === "function") onHydrated(data.state);
      } else {
        // First boot on Cloudflare D1: seed remote DB with initial store state
        this.save(currentState);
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
