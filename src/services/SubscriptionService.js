import { apiRequest } from "./apiClient";

export class SubscriptionService {
  static isWebPlatform() {
    const isElectron = typeof window !== "undefined" && Boolean(window.electronAPI || navigator.userAgent?.includes("Electron"));
    const isCapacitor = typeof window !== "undefined" && Boolean(window.Capacitor?.isNativePlatform?.());
    return !isElectron && !isCapacitor;
  }

  static async getStatus() {
    return apiRequest("/subscriptions/status");
  }

  static async createCheckout(plan, provider = null) {
    if (!this.isWebPlatform()) {
      throw new Error("Subscription management is only available on the web app.");
    }
    return apiRequest("/subscriptions/checkout", {
      method: "POST",
      body: { plan, ...(provider ? { provider } : {}) },
    });
  }

  static async verifyCheckout(transactionId) {
    return apiRequest(`/subscriptions/verify?transaction_id=${encodeURIComponent(transactionId)}`, {
      method: "POST",
    });
  }
}
