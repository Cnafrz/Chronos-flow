import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

export default function TermsOfService() {
  return (
    <div className="min-h-[100dvh] bg-background text-foreground px-6 py-12">
      <div className="mx-auto max-w-[680px] space-y-6">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </Link>

        <header className="space-y-2 border-b border-[var(--cf-border-subtle)] pb-5">
          <h1 className="font-heading text-[28px] font-medium tracking-[-0.02em]">Terms of Service</h1>
          <p className="font-mono text-[12px] text-muted-foreground">Effective December 2026</p>
        </header>

        <section className="space-y-4 text-[14px] leading-relaxed text-muted-foreground">
          <p>
            By using ChronosFlow, you agree to keep your account credentials confidential and choose
            a username that does not impersonate others or contain unsafe characters.
          </p>
          <h2 className="text-[15px] font-medium text-foreground pt-2">Your Content</h2>
          <p>
            You retain full ownership of all tasks, events, goals, and notes created inside
            ChronosFlow. You can export your calendar (ICS) and analytics (CSV/PDF) anytime.
          </p>
          <h2 className="text-[15px] font-medium text-foreground pt-2">Acceptable Use</h2>
          <p>
            Do not attempt to bypass authentication, probe other accounts, upload malicious files,
            or abuse service endpoints. Accounts violating these terms may be suspended.
          </p>
        </section>
      </div>
    </div>
  );
}
