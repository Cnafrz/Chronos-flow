import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import AnimatedBackground from "@/components/AnimatedBackground";

export default function PrivacyPolicy() {
  return (
    <div className="relative min-h-[100dvh] bg-background text-foreground px-6 py-12 overflow-hidden">
      <AnimatedBackground />
      <div className="relative z-10 mx-auto max-w-[680px] space-y-6">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </Link>

        <div className="cf-glass rounded-[22px] p-7 sm:p-8 space-y-6">
          <header className="space-y-2 border-b border-[var(--cf-border-subtle)] pb-5">
            <h1 className="font-heading text-[26px] font-semibold tracking-[-0.025em]">Privacy Policy</h1>
            <p className="font-mono text-[12px] text-muted-foreground">Effective December 2026</p>
          </header>

          <section className="space-y-4 text-[13.5px] leading-relaxed text-muted-foreground">
            <p>
              ChronosFlow collects only the information needed to run your personal planning workspace:
              your email address, display name, unique username, optional profile photo, and the tasks,
              schedules, events, goals, and notes you create.
            </p>
            <h2 className="text-[14.5px] font-semibold text-foreground pt-2">Partner Mode &amp; Visibility</h2>
            <p>
              Tasks default to private. Only items you explicitly mark as shared are visible to your
              linked accountability partner. Your email address and private notes are never shared.
            </p>
            <h2 className="text-[14.5px] font-semibold text-foreground pt-2">Data Storage &amp; Security</h2>
            <p>
              Passwords are stored as salted cryptographic hashes. Profile photos are restricted to
              safe raster formats (JPEG, PNG, WebP). You may update or delete your profile data at any
              time from your account settings.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
