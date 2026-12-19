const STORAGE_KEY = "cf_last_auth_method";
const ALLOWED_METHODS = new Set(["apple", "google", "email"]);

/**
 * Reads the last successful sign-in method ("apple" | "google" | "email").
 * Returns null if unset or invalid. Never stores tokens or personal data.
 */
export function getLastAuthMethod() {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return ALLOWED_METHODS.has(value) ? value : null;
  } catch {
    return null;
  }
}

/**
 * Persists the last successful sign-in method.
 * Only call after a sign-in or sign-up call succeeds.
 */
export function saveLastAuthMethod(method) {
  if (typeof window === "undefined" || !ALLOWED_METHODS.has(method)) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, method);
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}
