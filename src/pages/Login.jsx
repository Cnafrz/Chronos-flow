import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Mail, X } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { getLastAuthMethod, saveLastAuthMethod } from "@/lib/lastAuthMethod";
import PasswordInput from "@/components/PasswordInput";
import toast from "react-hot-toast";

function AppleLogo() {
  return (
    <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
    </svg>
  );
}

function GoogleLogo() {
  return (
    <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function LastUsedBadge() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute -top-2.5 end-3 rounded-full border border-white/15 bg-[#1C1F26] px-2 py-0.5 text-[10px] font-medium text-[#ECEEF2]"
    >
      Last used
    </span>
  );
}

export default function Login() {
  const { login, register, resetPassword } = useAuth();
  const navigate = useNavigate();

  const [lastUsed, setLastUsed] = useState(null);
  const [emailSheetOpen, setEmailSheetOpen] = useState(false);
  const [mode, setMode] = useState("login"); // login | register | reset
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLastUsed(getLastAuthMethod());
  }, []);

  const handleOAuthPlaceholder = (provider) => {
    // Do NOT update lastUsed because no sign-in succeeded.
    const name = provider === "apple" ? "Apple" : "Google";
    toast(`${name} sign-in is not configured yet. Please continue with email.`);
  };

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      if (mode === "reset") {
        await resetPassword(email.trim());
        setInfo("If an account exists for that email, a reset link has been prepared.");
      } else if (mode === "register") {
        await register(email.trim(), password);
        saveLastAuthMethod("email");
        setLastUsed("email");
        navigate("/");
      } else {
        await login(email.trim(), password);
        saveLastAuthMethod("email");
        setLastUsed("email");
        navigate("/");
      }
    } catch (err) {
      // Failed attempt must NOT overwrite lastUsed
      setError(err.message || "Authentication failed. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  const closeSheet = () => {
    setEmailSheetOpen(false);
    setError("");
    setInfo("");
    setMode("login");
  };

  return (
    <div
      className="relative min-h-[100dvh] w-full overflow-hidden flex flex-col bg-[#09080e] text-[#F4F4F5]"
      style={{
        paddingTop: "max(1.5rem, env(safe-area-inset-top))",
        paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))",
        paddingInlineStart: "max(1.5rem, env(safe-area-inset-left))",
        paddingInlineEnd: "max(1.5rem, env(safe-area-inset-right))",
      }}
    >
      {/* Full-bleed cosmic horological background */}
      <img
        src="/login-bg.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover object-center"
      />
      {/* Subtle scrim preserving the violet orbital glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(9,8,14,0.28) 0%, rgba(9,8,14,0.34) 48%, rgba(9,8,14,0.82) 86%, rgba(9,8,14,0.94) 100%)",
        }}
      />

      {/* Logo and wordmark only */}
      <header className="relative z-10 flex items-center justify-center pt-10 sm:pt-14">
        <div className="flex flex-col items-center gap-3.5">
          <img
            src="/chronosflow-logo.png"
            alt="ChronosFlow"
            className="h-16 w-16 rounded-[16px] object-cover"
          />
          <span className="font-heading text-[24px] font-semibold tracking-tight text-[#F4F4F5]">
            ChronosFlow
          </span>
        </div>
      </header>

      {/* Stacked auth buttons anchored low on mobile, balanced on desktop */}
      <main className="relative z-10 mt-auto sm:my-auto w-full max-w-[380px] mx-auto pt-12 pb-6 space-y-3">
        <div className="relative">
          <button
            type="button"
            onClick={() => handleOAuthPlaceholder("apple")}
            aria-label={lastUsed === "apple" ? "Continue with Apple, last used" : "Continue with Apple"}
            className="w-full h-[52px] rounded-[12px] bg-[#FFFFFF] text-[#0A0A0B] font-medium text-[15px] inline-flex items-center justify-center gap-2.5 hover:bg-[#F1F1F2] active:scale-[0.99] transition-[background-color,transform]"
          >
            <AppleLogo />
            <span>Continue with Apple</span>
          </button>
          {lastUsed === "apple" && <LastUsedBadge />}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => handleOAuthPlaceholder("google")}
            aria-label={lastUsed === "google" ? "Continue with Google, last used" : "Continue with Google"}
            className="w-full h-[52px] rounded-[12px] bg-[#F4F4F6] text-[#111113] font-medium text-[15px] inline-flex items-center justify-center gap-2.5 hover:bg-[#E7E7EB] active:scale-[0.99] transition-[background-color,transform]"
          >
            <GoogleLogo />
            <span>Continue with Google</span>
          </button>
          {lastUsed === "google" && <LastUsedBadge />}
        </div>

        <div className="relative pt-1">
          <button
            type="button"
            onClick={() => setEmailSheetOpen(true)}
            aria-label={lastUsed === "email" ? "Continue with email, last used" : "Continue with email"}
            className="w-full h-[52px] rounded-[12px] border border-white/15 bg-white/[0.06] text-[#ECEEF2] font-medium text-[15px] inline-flex items-center justify-center gap-2.5 hover:bg-white/[0.11] active:scale-[0.99] transition-all"
          >
            <Mail className="w-[18px] h-[18px] opacity-80" aria-hidden="true" />
            <span>Continue with email</span>
          </button>
          {lastUsed === "email" && <LastUsedBadge />}
        </div>
      </main>

      {/* Low-contrast legal links */}
      <footer className="relative z-10 flex items-center justify-center gap-5 text-[12px] text-white/60 pb-2">
        <a href="#/privacy" className="hover:text-white/90 transition-colors">
          Privacy policy
        </a>
        <a href="#/terms" className="hover:text-white/90 transition-colors">
          Terms of service
        </a>
      </footer>

      {/* Email flow sheet (separate overlay so main screen stays minimal) */}
      {emailSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Continue with email"
        >
          <div
            className="cf-glass dark w-full sm:max-w-[400px] rounded-t-[24px] sm:rounded-[22px] p-6 space-y-5"
            style={{ paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))" }}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-[18px] font-semibold text-[#F4F4F5]">
                {mode === "register"
                  ? "Create account"
                  : mode === "reset"
                  ? "Reset password"
                  : "Continue with email"}
              </h2>
              <button
                type="button"
                onClick={closeSheet}
                aria-label="Close"
                className="rounded-[8px] p-1.5 text-white/60 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <p className="rounded-[10px] border border-red-500/30 bg-red-500/10 px-3 py-2 text-[13px] text-red-300">
                {error}
              </p>
            )}
            {info && (
              <p className="rounded-[10px] border border-[var(--cf-mint-border)] bg-[var(--cf-mint-soft)] px-3 py-2 text-[13px] text-[var(--cf-mint)]">
                {info}
              </p>
            )}

            <form onSubmit={handleEmailSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="auth-email" className="block text-[12px] text-white/65 mb-1.5">
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoFocus
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-12 rounded-[10px] border border-white/15 bg-[#0E1014] px-3.5 text-[15px] text-white placeholder:text-white/55 outline-none focus:border-[var(--cf-mint)]"
                />
              </div>

              {mode !== "reset" && (
                <div>
                  <label htmlFor="auth-password" className="block text-[12px] text-white/65 mb-1.5">
                    Password
                  </label>
                  <PasswordInput
                    id="auth-password"
                    required
                    minLength={6}
                    autoComplete={mode === "register" ? "new-password" : "current-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full h-12 rounded-[10px] border border-white/15 bg-[#0E1014] px-3.5 text-[15px] text-white placeholder:text-white/55 outline-none focus:border-[var(--cf-mint)]"
                    buttonClassName="text-white/55 hover:text-white"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-[10px] bg-[var(--cf-mint)] text-[var(--cf-mint-ink)] font-semibold text-[15px] inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50 transition-all"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {mode === "register"
                    ? "Create account"
                    : mode === "reset"
                    ? "Send reset link"
                    : "Sign in"}
                </span>
              </button>
            </form>

            <div className="flex items-center justify-between text-[12px] text-white/60 pt-1">
              {mode === "login" ? (
                <>
                  <button type="button" onClick={() => { setError(""); setInfo(""); setMode("register"); }} className="hover:text-white">
                    Create account
                  </button>
                  <button type="button" onClick={() => { setError(""); setInfo(""); setMode("reset"); }} className="hover:text-white">
                    Forgot password?
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => { setError(""); setInfo(""); setMode("login"); }} className="hover:text-white">
                  Back to sign in
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
