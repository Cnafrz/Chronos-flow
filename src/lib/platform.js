/**
 * Returns true only on desktop macOS (never iOS/iPadOS/Android/Windows/Linux).
 */
export function isMacDesktop() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/Android|iPhone|iPad|iPod|Windows|Linux/i.test(ua) && !/Macintosh/i.test(ua)) {
    return false;
  }
  if (/iPhone|iPad|iPod|Android/i.test(ua)) return false;
  const platform = navigator.userAgentData?.platform || navigator.platform || "";
  return /Mac/i.test(platform) && !/iPhone|iPad|iPod/i.test(ua);
}

/**
 * Returns true on touch-first mobile/tablet browsers where keyboard shortcuts don't apply.
 */
export function isMobileDevice() {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
}

/**
 * Formats a shortcut label synced with the user's platform.
 * macOS desktop -> "⌘K" / Windows & Linux -> "Ctrl K" / mobile -> ""
 */
export function formatShortcut(key) {
  if (isMobileDevice()) return "";
  return isMacDesktop() ? `⌘${key}` : `Ctrl ${key}`;
}
