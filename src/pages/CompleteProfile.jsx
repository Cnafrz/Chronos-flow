import { useEffect, useRef, useState } from "react";
import { Camera, Check, Loader2, Trash2, X } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { AuthService } from "@/services/AuthService";
import {
  resizeAvatarToDataUrl,
  validateDisplayNameClient,
  validateUsernameClient,
} from "@/lib/validation";
import toast from "react-hot-toast";

export default function CompleteProfile() {
  const { user, logout } = useAuth();
  const [displayName, setDisplayName] = useState(
    user?.display_name && user.display_name !== "User" ? user.display_name : ""
  );
  const [username, setUsername] = useState(user?.username || "");
  const [profilePicture, setProfilePicture] = useState(user?.profile_picture || "");
  const [availability, setAvailability] = useState({ status: "idle", message: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef(null);

  const localUsernameCheck = username ? validateUsernameClient(username) : { valid: false, error: null, normalized: "" };

  useEffect(() => {
    const trimmed = username.trim();
    if (!trimmed) {
      setAvailability({ status: "idle", message: "" });
      return;
    }
    const check = validateUsernameClient(trimmed);
    if (!check.valid) {
      setAvailability({ status: "invalid", message: check.error });
      return;
    }

    let cancelled = false;
    setAvailability({ status: "checking", message: "Checking availability..." });
    const timer = setTimeout(async () => {
      try {
        const res = await AuthService.checkUsernameAvailable(check.normalized, user?.id);
        if (cancelled) return;
        if (res.available) {
          setAvailability({ status: "available", message: `@${res.username} is available` });
        } else {
          setAvailability({ status: "taken", message: res.reason || "This username is already taken" });
        }
      } catch {
        if (!cancelled) setAvailability({ status: "idle", message: "" });
      }
    }, 320);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, user?.id]);

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeAvatarToDataUrl(file, 256);
      setProfilePicture(dataUrl);
    } catch (err) {
      toast.error(err.message || "Could not process image");
    } finally {
      e.target.value = "";
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const nameCheck = validateDisplayNameClient(displayName);
    if (!nameCheck.valid) {
      setError(nameCheck.error);
      return;
    }
    const userCheck = validateUsernameClient(username);
    if (!userCheck.valid) {
      setError(userCheck.error);
      return;
    }
    if (availability.status === "taken") {
      setError("This username is already taken");
      return;
    }

    setSaving(true);
    try {
      await AuthService.updateProfile({
        displayName: nameCheck.cleaned,
        username: userCheck.normalized,
        profilePicture,
      });
      toast.success("Profile saved");
    } catch (err) {
      setError(err.message || "Could not save profile");
    } finally {
      setSaving(false);
    }
  };

  const initials = (displayName.trim() || user?.email || "U").slice(0, 2).toUpperCase();

  return (
    <div className="relative min-h-[100dvh] w-full flex items-center justify-center px-4 py-10 bg-[#09080e] text-[#F4F4F5] overflow-hidden">
      <img
        src="/login-bg.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover object-center"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(60% 55% at 62% 52%, rgba(109, 63, 224, 0.14) 0%, rgba(9, 8, 14, 0.65) 65%, rgba(9, 8, 14, 0.88) 100%)",
        }}
      />
      <div className="cf-glass dark relative z-10 w-full max-w-[420px] rounded-[22px] p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5 text-center">
          <img
            src="/chronosflow-logo.png"
            alt="ChronosFlow"
            className="h-10 w-10 rounded-[10px] object-cover mx-auto mb-3"
          />
          <h1 className="font-heading text-[22px] font-medium tracking-[-0.02em] text-foreground">
            Complete your profile
          </h1>
          <p className="text-[13px] text-muted-foreground">
            Set your name and a unique username to get started
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Optional Avatar */}
          <div className="flex flex-col items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="group relative h-20 w-20 rounded-full overflow-hidden border border-[var(--cf-border-default)] bg-[var(--cf-surface-2)] flex items-center justify-center hover:border-[var(--cf-mint-border)] transition-colors"
                aria-label="Upload optional profile photo"
              >
                {profilePicture ? (
                  <img src={profilePicture} alt="Profile preview" className="h-full w-full object-cover" />
                ) : (
                  <span className="font-heading text-[20px] font-medium text-muted-foreground">{initials}</span>
                )}
                <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                  <Camera className="w-5 h-5" />
                </span>
              </button>
              {profilePicture && (
                <button
                  type="button"
                  onClick={() => setProfilePicture("")}
                  aria-label="Remove profile photo"
                  className="absolute -bottom-1 -end-1 h-7 w-7 rounded-full border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] text-muted-foreground hover:text-destructive flex items-center justify-center transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoChange}
              className="hidden"
            />
            <span className="text-[11px] text-muted-foreground">Profile photo (optional · JPG, PNG, WebP)</span>
          </div>

          {error && (
            <div className="rounded-[8px] border border-destructive/30 bg-destructive/10 px-3 py-2 text-[12px] text-destructive">
              {error}
            </div>
          )}

          {/* Full Name */}
          <div className="space-y-1.5">
            <label htmlFor="complete-name" className="block text-[12px] font-medium text-muted-foreground">
              Full name
            </label>
            <input
              id="complete-name"
              type="text"
              required
              autoComplete="name"
              placeholder="Sina Farzad"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-11 rounded-[8px] border border-[var(--cf-border-default)] bg-background px-3 text-[16px] sm:text-[14px] text-foreground placeholder:text-muted-foreground/60 outline-none focus:border-[var(--cf-mint-border)] transition-colors"
            />
          </div>

          {/* Unique Username */}
          <div className="space-y-1.5">
            <label htmlFor="complete-username" className="block text-[12px] font-medium text-muted-foreground">
              Username
            </label>
            <div className="flex h-11 items-center rounded-[8px] border border-[var(--cf-border-default)] bg-background px-3 focus-within:border-[var(--cf-mint-border)] transition-colors">
              <span className="font-mono text-[14px] text-muted-foreground me-1 select-none">@</span>
              <input
                id="complete-username"
                type="text"
                dir="ltr"
                required
                autoComplete="username"
                placeholder="sina_flow"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="flex-1 min-w-0 bg-transparent font-mono text-[16px] sm:text-[14px] text-foreground placeholder:text-muted-foreground/60 outline-none"
              />
              {availability.status === "checking" && (
                <Loader2 className="w-4 h-4 animate-spin text-muted-foreground shrink-0" />
              )}
              {availability.status === "available" && (
                <Check className="w-4 h-4 text-[var(--cf-mint)] shrink-0" />
              )}
              {(availability.status === "taken" || availability.status === "invalid") && (
                <X className="w-4 h-4 text-destructive shrink-0" />
              )}
            </div>
            {availability.message ? (
              <p
                className={`text-[11px] ${
                  availability.status === "available"
                    ? "text-[var(--cf-mint)]"
                    : availability.status === "checking"
                    ? "text-muted-foreground"
                    : "text-destructive"
                }`}
              >
                {availability.message}
              </p>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                5–30 characters · starts with a–z · only letters, numbers, dot, underscore, hyphen
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={
              saving ||
              !localUsernameCheck.valid ||
              availability.status === "taken" ||
              availability.status === "checking"
            }
            className="w-full h-11 rounded-[8px] bg-[var(--cf-mint)] text-[var(--cf-mint-ink)] text-[14px] font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-45"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Save &amp; continue</span>
          </button>
        </form>

        <div className="pt-2 border-t border-[var(--cf-border-subtle)] text-center">
          <button
            type="button"
            onClick={logout}
            className="text-[12px] text-muted-foreground hover:text-foreground transition-colors"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
