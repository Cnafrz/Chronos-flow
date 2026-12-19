import { Flame } from "lucide-react";

export default function StreakBadge({ streak }) {
  return (
    <div
      dir="ltr"
      className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] px-2.5 py-1 text-[12px] font-medium text-muted-foreground"
    >
      <Flame className="w-3.5 h-3.5 text-foreground/75" />
      <span className="font-mono text-foreground tabular-nums font-medium">{streak}</span>
      <span>day streak</span>
    </div>
  );
}
