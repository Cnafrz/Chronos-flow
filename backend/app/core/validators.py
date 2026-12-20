import re

USERNAME_MIN_LEN = 5
USERNAME_MAX_LEN = 30
MAX_AVATAR_DATA_URL_LEN = 450_000  # ~330 KB decoded binary

USERNAME_ALLOWLIST_RE = re.compile(r"^[a-z][a-z0-9._-]{4,29}$")
CONSECUTIVE_SEP_RE = re.compile(r"[._-]{2,}")
DANGEROUS_CONTROL_OR_BIDI_RE = re.compile(r"[\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]")
SAFE_DATA_IMAGE_RE = re.compile(r"^data:image/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$")

RESERVED_USERNAMES = frozenset({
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
})


def validate_username(raw: str | None) -> str:
    """
    Validates and normalizes a username using a strict security allowlist.
    Rules:
      - 5 to 30 characters (strictly longer than 4)
      - ASCII lowercase letters, digits, dot, underscore, hyphen only
      - Starts with a letter; cannot end with '.', '_', or '-'
      - No consecutive '.', '_', or '-'
      - No spaces, control/bidi/zero-width chars, HTML/SQL/shell metacharacters
      - Not in reserved usernames list
    """
    if raw is None or not isinstance(raw, str):
        raise ValueError("Username is required")

    trimmed = raw.strip()
    if DANGEROUS_CONTROL_OR_BIDI_RE.search(trimmed):
        raise ValueError("Username contains invalid or invisible characters")

    if trimmed.startswith("@"):
        raise ValueError("Enter your username without the @ symbol")

    normalized = trimmed.lower()
    if len(normalized) < USERNAME_MIN_LEN:
        raise ValueError(f"Username must be at least {USERNAME_MIN_LEN} characters long")
    if len(normalized) > USERNAME_MAX_LEN:
        raise ValueError(f"Username must be at most {USERNAME_MAX_LEN} characters long")

    if any(ch.isspace() for ch in normalized):
        raise ValueError("Username cannot contain spaces")

    if not normalized[0].isascii() or not normalized[0].isalpha():
        raise ValueError("Username must start with an English letter (a-z)")

    if not USERNAME_ALLOWLIST_RE.match(normalized):
        raise ValueError("Username may only contain letters (a-z), numbers (0-9), dots (.), underscores (_), and hyphens (-)")

    if normalized[-1] in "._-":
        raise ValueError("Username cannot end with a dot, underscore, or hyphen")

    if CONSECUTIVE_SEP_RE.search(normalized):
        raise ValueError("Username cannot contain consecutive dots, underscores, or hyphens")

    if normalized in RESERVED_USERNAMES:
        raise ValueError("This username is reserved")

    return normalized


def validate_display_name(raw: str | None) -> str:
    if raw is None or not isinstance(raw, str):
        raise ValueError("Full name is required")

    cleaned = raw.strip()
    if DANGEROUS_CONTROL_OR_BIDI_RE.search(cleaned):
        raise ValueError("Name contains invalid characters")
    if "<" in cleaned or ">" in cleaned:
        raise ValueError("Name cannot contain angle brackets (< or >)")
    if len(cleaned) < 2:
        raise ValueError("Full name must be at least 2 characters long")
    if len(cleaned) > 80:
        raise ValueError("Full name must be at most 80 characters long")
    return cleaned


def validate_profile_picture(raw: str | None) -> str:
    if raw is None or raw == "":
        return ""
    if not isinstance(raw, str):
        raise ValueError("Invalid profile picture")
    cleaned = raw.strip()
    if not cleaned:
        return ""
    if cleaned.lower().startswith("data:image/svg"):
        raise ValueError("SVG images are not allowed for security reasons")
    if cleaned.lower().startswith("data:"):
        if len(cleaned) > MAX_AVATAR_DATA_URL_LEN:
            raise ValueError("Profile photo is too large (max ~330 KB)")
        if not SAFE_DATA_IMAGE_RE.match(cleaned):
            raise ValueError("Profile photo must be JPEG, PNG, or WebP")
        return cleaned
    if cleaned.startswith("https://") or cleaned.startswith("http://"):
        if len(cleaned) > 1000 or DANGEROUS_CONTROL_OR_BIDI_RE.search(cleaned):
            raise ValueError("Invalid profile photo URL")
        return cleaned
    raise ValueError("Profile photo must be an uploaded JPEG, PNG, WebP image or HTTPS URL")
