export const USERNAME_MIN_LEN = 5;
export const USERNAME_MAX_LEN = 30;
export const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];

const USERNAME_ALLOWLIST_RE = /^[a-z][a-z0-9._-]{4,29}$/;
const CONSECUTIVE_SEP_RE = /[._-]{2,}/;
// eslint-disable-next-line no-control-regex
const DANGEROUS_CONTROL_OR_BIDI_RE = /[\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/;

export const RESERVED_USERNAMES = new Set([
  "admin",
  "administrator",
  "root",
  "system",
  "support",
  "help",
  "chronos",
  "chronosflow",
  "api",
  "auth",
  "login",
  "logout",
  "register",
  "signup",
  "signin",
  "settings",
  "account",
  "billing",
  "pricing",
  "partner",
  "privacy",
  "terms",
  "security",
  "official",
  "staff",
  "owner",
  "mod",
  "moderator",
  "null",
  "undefined",
  "home",
  "app",
  "dashboard",
  "profile",
]);

/**
 * Validates username client-side using the exact same allowlist as the backend.
 * Returns { valid: boolean, normalized: string, error: string | null }.
 */
export function validateUsernameClient(raw) {
  if (typeof raw !== "string" || !raw.trim()) {
    return { valid: false, normalized: "", error: "Username is required" };
  }
  const trimmed = raw.trim();
  if (DANGEROUS_CONTROL_OR_BIDI_RE.test(trimmed)) {
    return { valid: false, normalized: "", error: "Username contains invalid or invisible characters" };
  }
  if (trimmed.startsWith("@")) {
    return { valid: false, normalized: "", error: "Enter your username without the @ symbol" };
  }
  const normalized = trimmed.toLowerCase();
  if (normalized.length < USERNAME_MIN_LEN) {
    return { valid: false, normalized, error: `Username must be at least ${USERNAME_MIN_LEN} characters long` };
  }
  if (normalized.length > USERNAME_MAX_LEN) {
    return { valid: false, normalized, error: `Username must be at most ${USERNAME_MAX_LEN} characters long` };
  }
  if (/\s/.test(normalized)) {
    return { valid: false, normalized, error: "Username cannot contain spaces" };
  }
  if (!/^[a-z]/.test(normalized)) {
    return { valid: false, normalized, error: "Username must start with an English letter (a-z)" };
  }
  if (!USERNAME_ALLOWLIST_RE.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: "Only letters (a-z), numbers (0-9), dots (.), underscores (_), and hyphens (-) are allowed",
    };
  }
  if (/[._-]$/.test(normalized)) {
    return { valid: false, normalized, error: "Username cannot end with a dot, underscore, or hyphen" };
  }
  if (CONSECUTIVE_SEP_RE.test(normalized)) {
    return { valid: false, normalized, error: "Username cannot contain consecutive dots, underscores, or hyphens" };
  }
  if (RESERVED_USERNAMES.has(normalized)) {
    return { valid: false, normalized, error: "This username is reserved" };
  }
  return { valid: true, normalized, error: null };
}

export function validateDisplayNameClient(raw) {
  if (typeof raw !== "string" || !raw.trim()) {
    return { valid: false, cleaned: "", error: "Full name is required" };
  }
  const cleaned = raw.trim();
  if (DANGEROUS_CONTROL_OR_BIDI_RE.test(cleaned)) {
    return { valid: false, cleaned, error: "Name contains invalid characters" };
  }
  if (cleaned.includes("<") || cleaned.includes(">")) {
    return { valid: false, cleaned, error: "Name cannot contain angle brackets (< or >)" };
  }
  if (cleaned.length < 2) {
    return { valid: false, cleaned, error: "Full name must be at least 2 characters long" };
  }
  if (cleaned.length > 80) {
    return { valid: false, cleaned, error: "Full name must be at most 80 characters long" };
  }
  return { valid: true, cleaned, error: null };
}

export function resizeAvatarToDataUrl(file, maxSize = 256) {
  return new Promise((resolve, reject) => {
    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      reject(new Error("Please upload a JPEG, PNG, or WebP image (SVG is not allowed)"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => reject(new Error("Could not read image file"));
      img.src = String(reader.result || "");
    };
    reader.onerror = () => reject(new Error("Could not read image file"));
    reader.readAsDataURL(file);
  });
}
