import { apiRequest, tokenStorage } from "./apiClient";

function normalizeUser(apiUser) {
  if (!apiUser) return null;
  return {
    ...apiUser,
    uid: apiUser.id,
    displayName: apiUser.display_name,
    profilePicture: apiUser.profile_picture,
    timeZone: apiUser.time_zone,
    preferredLanguage: apiUser.preferred_language,
    themePreference: apiUser.theme_preference,
  };
}

export class AuthService {
  static _listeners = new Set();

  static _notify(user) {
    AuthService._listeners.forEach((cb) => {
      try {
        cb(user);
      } catch (e) {
        console.error("Auth listener error:", e);
      }
    });
  }

  static initializeAuth(onAuthChange) {
    AuthService._listeners.add(onAuthChange);
    (async () => {
      if (!tokenStorage.getAccess() && !tokenStorage.getRefresh()) {
        onAuthChange(null);
        return;
      }
      try {
        const me = await apiRequest("/auth/me");
        onAuthChange(normalizeUser(me));
      } catch (err) {
        if (err.status === 401) {
          tokenStorage.clear();
          onAuthChange(null);
        } else {
          // Offline fallback: decode JWT sub if available
          onAuthChange(this._getCachedOfflineUser());
        }
      }
    })();

    return () => {
      AuthService._listeners.delete(onAuthChange);
    };
  }

  static _getCachedOfflineUser() {
    try {
      const raw = localStorage.getItem("cf_cached_user");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  static _cacheUser(user) {
    if (user) {
      localStorage.setItem("cf_cached_user", JSON.stringify(user));
    } else {
      localStorage.removeItem("cf_cached_user");
    }
  }

  static async login(email, password) {
    const res = await apiRequest("/auth/login", {
      method: "POST",
      body: { email, password },
      skipAuth: true,
    });
    tokenStorage.setTokens(res.access_token, res.refresh_token);
    const user = normalizeUser(res.user);
    this._cacheUser(user);
    this._notify(user);
    return user;
  }

  static async checkUsernameAvailable(username, excludeUserId = null) {
    const params = new URLSearchParams({ username });
    if (excludeUserId) params.set("exclude_user_id", excludeUserId);
    return apiRequest(`/auth/username-available?${params.toString()}`, {
      skipAuth: true,
    });
  }

  static async register(email, password, displayName = null, username = null, profilePicture = "") {
    const res = await apiRequest("/auth/register", {
      method: "POST",
      body: {
        email,
        password,
        display_name: displayName,
        username,
        profile_picture: profilePicture,
        time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        preferred_language: navigator.language || "fa-IR",
      },
      skipAuth: true,
    });
    tokenStorage.setTokens(res.access_token, res.refresh_token);
    const user = normalizeUser(res.user);
    this._cacheUser(user);
    this._notify(user);
    return user;
  }

  static async resetPassword(email) {
    return apiRequest("/auth/forgot-password", {
      method: "POST",
      body: { email },
      skipAuth: true,
    });
  }

  static async updateProfile(updates) {
    const payload = {
      ...(updates.displayName !== undefined ? { display_name: updates.displayName } : {}),
      ...(updates.display_name !== undefined ? { display_name: updates.display_name } : {}),
      ...(updates.username !== undefined ? { username: updates.username } : {}),
      ...(updates.profilePicture !== undefined ? { profile_picture: updates.profilePicture } : {}),
      ...(updates.profile_picture !== undefined ? { profile_picture: updates.profile_picture } : {}),
      ...(updates.timeZone !== undefined ? { time_zone: updates.timeZone } : {}),
      ...(updates.preferredLanguage !== undefined ? { preferred_language: updates.preferredLanguage } : {}),
      ...(updates.themePreference !== undefined ? { theme_preference: updates.themePreference } : {}),
      ...(updates.settings !== undefined ? { settings: updates.settings } : {}),
    };
    const updated = await apiRequest("/auth/me", { method: "PATCH", body: payload });
    const user = normalizeUser(updated);
    this._cacheUser(user);
    this._notify(user);
    return user;
  }

  static async getMe() {
    const me = await apiRequest("/auth/me");
    const user = normalizeUser(me);
    this._cacheUser(user);
    return user;
  }

  static async changePassword(currentPassword, newPassword) {
    const updated = await apiRequest("/auth/change-password", {
      method: "POST",
      body: { current_password: currentPassword, new_password: newPassword },
    });
    const user = normalizeUser(updated);
    this._cacheUser(user);
    this._notify(user);
    return user;
  }

  static async logout() {
    tokenStorage.clear();
    this._cacheUser(null);
    this._notify(null);
  }
}
