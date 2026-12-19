import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ListOrdered } from "lucide-react";
import { buildDayTimeline, formatMinutesToTime } from "@/lib/timeline";

function getNowMinutes() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

export default function TodayTimeline({ tasks, weeklyBlocks, calendarEvents }) {
  const [nowMin, setNowMin] = useState(getNowMinutes);

  useEffect(() => {
    const id = window.setInterval(() => setNowMin(getNowMinutes()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const timeline = useMemo(
    () => buildDayTimeline({ tasks, weeklyBlocks, calendarEvents }),
    [tasks, weeklyBlocks, calendarEvents]
  );

  const conflictCount = timeline.filter((item) => item.hasConflict).length;
  const totalMinutes = timeline.reduce((sum, item) => sum + Math.max(0, item.endMin - item.startMin), 0);
  const plannedLabel = totalMinutes >= 60
    ? `${Math.round((totalMinutes / 60) * 10) / 10}h planned`
    : totalMinutes > 0 ? `${totalMinutes}m planned` : "Open";

  const nowLabel = formatMinutesToTime(nowMin);
  const nowInsertIndex = useMemo(() => {
    const idx = timeline.findIndex((item) => item.startMin > nowMin);
    return idx === -1 ? timeline.length : idx;
  }, [timeline, nowMin]);

  const upNextId = useMemo(() => {
    const next = timeline.find((item) => item.endMin > nowMin && !item.completed);
    return next?.id || null;
  }, [timeline, nowMin]);

  const nowMarker = (
    <div key="now-marker" aria-label={`Current time ${nowLabel}`} className="flex items-center gap-2 py-1.5">
      <span dir="ltr" className="text-[11px] font-semibold text-[var(--cf-amber)] tabular-nums w-11 shrink-0 text-end">
        {nowLabel}
      </span>
      <span className="h-2 w-2 rounded-full bg-[var(--cf-amber)] shrink-0" />
      <div className="h-[1.5px] flex-1 bg-[var(--cf-amber)]" />
      <span className="text-[11px] font-semibold text-[var(--cf-amber)]">Now</span>
    </div>
  );

  return (
    <section
      aria-label="Timeline"
      className="rounded-[16px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-4"
    >
      <div className="flex items-center justify-between gap-2 mb-4">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.06em] text-[var(--cf-mint)]">
          <ListOrdered className="h-3.5 w-3.5" />
          TIMELINE
        </span>
        {conflictCount > 0 ? (
          <span dir="ltr" className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--cf-conflict-border)] bg-[var(--cf-conflict-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--cf-conflict)] tabular-nums">
            <AlertTriangle className="h-3 w-3" />
            {conflictCount} overlap{conflictCount > 1 ? "s" : ""}
          </span>
        ) : (
          <span dir="ltr" className="text-[11px] text-muted-foreground tabular-nums">{plannedLabel}</span>
        )}
      </div>

      {timeline.length === 0 ? (
        <div className="space-y-3">
          {nowMarker}
          <div className="rounded-[12px] border border-dashed border-[var(--cf-border-default)] px-4 py-6 text-center">
            <p className="text-[13px] text-muted-foreground">No timed blocks yet today.</p>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {timeline.map((item, idx) => {
            const isUpNext = item.id === upNextId && !item.hasConflict;
            return (
              <div key={item.id} className="space-y-2.5">
                {idx === nowInsertIndex && nowMarker}
                <div className="grid grid-cols-[44px_minmax(0,1fr)] gap-2.5 items-start">
                  <span dir="ltr" className="text-[11px] text-muted-foreground tabular-nums pt-2.5 text-end">
                    {item.startTime}
                  </span>
                  <div
                    className={`rounded-[12px] border px-3 py-2.5 transition-colors duration-150 ${
                      item.hasConflict
                        ? "border-[var(--cf-conflict-border)] bg-[var(--cf-conflict-soft)]"
                        : isUpNext
                        ? "border-[var(--cf-mint-border)] bg-[var(--cf-surface-2)]"
                        : "border-[var(--cf-border-default)] bg-[var(--cf-surface-2)]/70"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`text-[13px] font-medium truncate ${
                          item.completed ? "line-through text-muted-foreground" : "text-foreground"
                        }`}
                      >
                        {item.title}
                      </p>
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          item.hasConflict
                            ? "bg-[var(--cf-conflict)]"
                            : isUpNext
                            ? "bg-[var(--cf-mint)]"
                            : "bg-muted-foreground/50"
                        }`}
                      />
                    </div>
                    <p dir="ltr" className="mt-1 text-[11px] text-muted-foreground tabular-nums text-start">
                      {item.startTime} – {item.endTime}
                      {isUpNext ? " · Up next" : item.kind === "weekly" ? " · Weekly" : item.kind === "event" ? " · Event" : ""}
                    </p>
                    {item.hasConflict && (
                      <p className="mt-1 text-[11px] text-[var(--cf-conflict)]">
                        Overlap with {item.conflictTitles.join(", ")}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {nowInsertIndex === timeline.length && nowMarker}
        </div>
      )}
    </section>
  );
}
