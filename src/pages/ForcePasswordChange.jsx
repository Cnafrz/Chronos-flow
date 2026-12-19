import { useState } from "react";
import { Loader2, ShieldAlert } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import AuthLayout from "@/components/AuthLayout";

export default function ForcePasswordChange() {
  const { changePassword, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await changePassword(currentPassword, newPassword);
    } catch (err) {
      setError(err.message || "Could not change password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Your account uses a one-time temporary password. Choose a new password to continue."
    >
      <div className="mb-4 flex items-center gap-2 rounded-[10px] border border-[var(--cf-amber-border)] bg-[var(--cf-amber-soft)] px-3 py-2 text-[12px] text-[var(--cf-amber)]">
        <ShieldAlert className="w-4 h-4 shrink-0" />
        <span>Required on first sign-in</span>
      </div>

      {error && (
        <p className="mb-4 rounded-[10px] border border-red-500/30 bg-red-500/10 px-3 py-2 text-[13px] text-red-400">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label htmlFor="cp-current" className="block text-[12px] text-muted-foreground mb-1">
            Temporary password
          </label>
          <input
            id="cp-current"
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full h-11 rounded-[10px] border border-[var(--cf-border-default)] bg-background px-3 text-[14px] outline-none focus:border-[var(--cf-mint)]"
          />
        </div>
        <div>
          <label htmlFor="cp-new" className="block text-[12px] text-muted-foreground mb-1">
            New password (min 8 characters)
          </label>
          <input
            id="cp-new"
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full h-11 rounded-[10px] border border-[var(--cf-border-default)] bg-background px-3 text-[14px] outline-none focus:border-[var(--cf-mint)]"
          />
        </div>
        <div>
          <label htmlFor="cp-confirm" className="block text-[12px] text-muted-foreground mb-1">
            Confirm new password
          </label>
          <input
            id="cp-confirm"
            type="password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full h-11 rounded-[10px] border border-[var(--cf-border-default)] bg-background px-3 text-[14px] outline-none focus:border-[var(--cf-mint)]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full h-11 rounded-[10px] bg-[var(--cf-mint)] text-[var(--cf-mint-ink)] font-semibold text-[14px] inline-flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>Update password</span>
        </button>
        <button
          type="button"
          onClick={logout}
          className="w-full py-2 text-[12px] text-muted-foreground hover:text-foreground"
        >
          Sign out
        </button>
      </form>
    </AuthLayout>
  );
}
