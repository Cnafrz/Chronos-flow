import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ListOrdered, Plus } from "lucide-react";
import { buildDayTimeline, formatMinutesToTime } from "@/lib/timeline";

function getNowMinutes() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function formatDurationShort(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

export default function TodayTimeline({ tasks, weeklyBlocks, calendarEvents, onPickFreeSlot }) {
  const [nowMin, setNowMin] = useState(getNowMinutes);

  useEffect(() => {
    const id = window.setInterval(() => setNowMin(getNowMinutes()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const timeline = useMemo(
    () => buildDayTimeline({ tasks, weeklyBlocks, calendarEvents }),
    [tasks, weeklyBlocks, calendarEvents]
  );

  // Merge busy items with Free gap slots (>= 15 min) between them
  const entries = useMemo(() => {
    const result = [];
    let totalPlanned = 0;
    let totalFree = 0;
    let maxEnd = 0;

    for (let i = 0; i < timeline.length; i++) {
      const item = timeline[i];
      totalPlanned += Math.max(0, item.endMin - item.startMin);

      if (i > 0 && item.startMin > maxEnd) {
        const gap = item.startMin - maxEnd;
        if (gap >= 15) {
          totalFree += gap;
          result.push({
            kind: "free",
            id: `free-${maxEnd}-${item.startMin}`,
            startMin: maxEnd,
            endMin: item.startMin,
            startTime: formatMinutesToTime(maxEnd),
            endTime: formatMinutesToTime(item.startMin),
            gapMinutes: gap,
          });
        }
      }

      result.push({ ...item, isEntryTask: true });
      maxEnd = Math.max(maxEnd, item.endMin);
    }

    return { entries: result, totalPlanned, totalFree };
  }, [timeline]);

  const conflictCount = timeline.filter((item) => item.hasConflict).length;
  const plannedLabel =
    entries.totalPlanned > 0 ? `${formatDurationShort(entries.totalPlanned)} planned` : "Open";
  const freeLabel =
    entries.totalFree > 0 ? `${formatDurationShort(entries.totalFree)} free` : null;

  const nowLabel = formatMinutesToTime(nowMin);
  const nowInsertIndex = useMemo(() => {
    const idx = entries.entries.findIndex((item) => item.startMin > nowMin);
    return idx === -1 ? entries.entries.length : idx;
  }, [entries.entries, nowMin]);

  const upNextId = useMemo(() => {
    const next = timeline.find((item) => item.endMin > nowMin && !item.completed);
    return next?.id || null;
  }, [timeline, nowMin]);

  const nowMarker = (
    <div key="now-marker" aria-label={`Current time ${nowLabel}`} className="flex items-center gap-2 py-1.5">
      <span dir="ltr" className="font-mono text-[11px] font-semibold text-[var(--cf-mint)] tabular-nums w-11 shrink-0 text-end">
        {nowLabel}
      </span>
      <span className="h-2 w-2 rounded-full bg-[var(--cf-mint)] shrink-0" />
      <div className="h-[1.5px] flex-1 bg-[var(--cf-mint)]" />
      <span className="text-[11px] font-semibold text-[var(--cf-mint)]">Now</span>
    </div>
  );

  return (
    <section aria-label="Timeline">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground">
          <ListOrdered className="h-3.5 w-3.5 text-muted-foreground" />
          <span>Timeline</span>
        </h2>
        {conflictCount > 0 ? (
          <span dir="ltr" className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--cf-amber-border)] bg-[var(--cf-amber-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--cf-amber)] tabular-nums">
            <AlertTriangle className="h-3 w-3" />
            {conflictCount} overlap{conflictCount > 1 ? "s" : ""}
          </span>
        ) : (
          <span dir="ltr" className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {plannedLabel}{freeLabel ? ` · ${freeLabel}` : ""}
          </span>
        )}
      </div>

      {entries.entries.length === 0 ? (
        <div className="space-y-3">
          {nowMarker}
          <div className="rounded-[12px] border border-dashed border-[var(--cf-border-default)] px-4 py-6 text-center">
            <p className="text-[13px] text-muted-foreground">No timed blocks yet today.</p>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {entries.entries.map((item, idx) => (
            <div key={item.id} className="space-y-2">
              {idx === nowInsertIndex && nowMarker}
              {item.kind === "free" ? (
                <div className="grid grid-cols-[44px_minmax(0,1fr)] gap-2.5 items-center">
                  <span dir="ltr" className="font-mono text-[11px] text-muted-foreground/75 tabular-nums text-end">
                    {item.startTime}
                  </span>
                  <button
                    type="button"
                    onClick={() => onPickFreeSlot?.(item.startTime, item.endTime)}
                    aria-label={`Add task in free slot ${item.startTime} to ${item.endTime}`}
                    className="w-full flex items-center justify-between gap-2 rounded-[10px] border border-dashed border-[var(--cf-border-default)] bg-transparent px-3 py-2 text-[12px] text-muted-foreground hover:border-[var(--cf-mint-border)] hover:text-foreground transition-colors"
                  >
                    <span dir="ltr" className="font-mono tabular-nums">
                      Free · {item.startTime}–{item.endTime}
                    </span>
                    <Plus className="h-3.5 w-3.5 text-[var(--cf-mint)] shrink-0" />
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-[44px_minmax(0,1fr)] gap-2.5 items-start">
                  <span dir="ltr" className="font-mono text-[11px] text-muted-foreground tabular-nums pt-2.5 text-end">
                    {item.startTime}
                  </span>
                  <div
                    className={`rounded-[12px] border px-3 py-2.5 transition-colors duration-150 ${
                      item.hasConflict
                        ? "border-[var(--cf-amber-border)] bg-[var(--cf-amber-soft)]"
                        : "border-[var(--cf-border-default)] bg-[var(--cf-surface-1)]"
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
                            ? "bg-[var(--cf-amber)]"
                            : item.id === upNextId
                            ? "bg-[var(--cf-mint)]"
                            : "bg-muted-foreground/45"
                        }`}
                      />
                    </div>
                    <p dir="ltr" className="mt-1 font-mono text-[11px] text-muted-foreground tabular-nums text-start">
                      {item.startTime} – {item.endTime}
                      {item.id === upNextId && !item.hasConflict
                        ? " · Up next"
                        : item.kind === "weekly"
                        ? " · Weekly"
                        : item.kind === "event"
                        ? " · Event"
                        : ""}
                    </p>
                    {item.hasConflict && (
                      <p className="mt-1 text-[11px] text-[var(--cf-amber)]">
                        Overlap with {item.conflictTitles.join(", ")}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
          {nowInsertIndex === entries.entries.length && nowMarker}
        </div>
      )}
    </section>
  );
}
