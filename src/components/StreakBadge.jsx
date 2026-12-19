import { Flame } from "lucide-react";

export default function StreakBadge({ streak }) {
  return (
    <div
      dir="ltr"
      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--cf-amber-border)] bg-[var(--cf-amber-soft)] px-3 py-1 text-[12px] font-medium text-[var(--cf-amber)]"
    >
      <Flame className="w-3.5 h-3.5" fill={streak > 0 ? "currentColor" : "none"} />
      <span className="tabular-nums font-semibold">{streak}</span>
      <span>day streak</span>
    </div>
  );
}
