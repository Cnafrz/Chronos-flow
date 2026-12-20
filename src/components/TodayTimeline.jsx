import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Plus } from "lucide-react";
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

export default function TodayTimeline({
  tasks,
  weeklyBlocks,
  calendarEvents,
  dayEndMin = 24 * 60,
  dayEndLabel = "00:00",
  onPickFreeSlot,
}) {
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

    const DAY_END = dayEndMin;
    if (timeline.length > 0 && maxEnd < DAY_END && DAY_END - maxEnd >= 15) {
      totalFree += DAY_END - maxEnd;
      result.push({
        kind: "free",
        id: `free-${maxEnd}-${DAY_END}`,
        startMin: maxEnd,
        endMin: DAY_END,
        startTime: formatMinutesToTime(maxEnd),
        endTime: DAY_END >= 24 * 60 ? "00:00" : formatMinutesToTime(DAY_END),
        gapMinutes: DAY_END - maxEnd,
      });
    }

    const endOfDayLabel = maxEnd > DAY_END ? formatMinutesToTime(maxEnd) : dayEndLabel;
    return { entries: result, totalPlanned, totalFree, endOfDayLabel };
  }, [timeline, dayEndMin, dayEndLabel]);

  const conflictCount = timeline.filter((item) => item.hasConflict).length;
  const freeLabel =
    entries.totalFree > 0 ? `${formatDurationShort(entries.totalFree)} free` : "No gaps";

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
    <div
      key="now-marker"
      aria-label={`Current time ${nowLabel}`}
      className="flex items-center gap-2 py-1.5 -ms-[24.5px]"
    >
      <span className="h-2 w-2 rounded-full bg-[var(--cf-mint)] shrink-0 ring-2 ring-background" />
      <span dir="ltr" className="font-mono text-[11px] font-medium text-[var(--cf-mint)] tabular-nums shrink-0">
        {nowLabel} Now
      </span>
      <div className="h-[1px] flex-1 bg-[var(--cf-mint)]" />
    </div>
  );

  const endOfDayMarker = (
    <div className="flex items-center gap-2 pt-3 pb-1 -ms-[24px]">
      <span className="h-[7px] w-[7px] rounded-full border border-[var(--cf-border-strong)] bg-background shrink-0" />
      <span dir="ltr" className="font-mono text-[11px] text-muted-foreground/80 tabular-nums shrink-0">
        {entries.endOfDayLabel} · End of day
      </span>
      <div className="h-px flex-1 bg-[var(--cf-border-subtle)]" />
    </div>
  );

  return (
    <section
      aria-label="Timeline"
      className="lg:border-s lg:border-[var(--cf-border-subtle)] lg:ps-5 border-t border-[var(--cf-border-subtle)] pt-6 lg:border-t-0 lg:pt-0"
    >
      <div className="flex items-center justify-between gap-2 mb-4">
        <h2 className="text-[12px] font-medium text-muted-foreground">Timeline</h2>
        {conflictCount > 0 ? (
          <span dir="ltr" className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[var(--cf-amber)] tabular-nums">
            <AlertTriangle className="h-3 w-3" />
            {conflictCount} overlap{conflictCount > 1 ? "s" : ""}
          </span>
        ) : (
          <span dir="ltr" className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {freeLabel}
          </span>
        )}
      </div>

      {entries.entries.length === 0 ? (
        <div className="space-y-4">
          {nowMarker}
          <div className="rounded-[10px] border border-dashed border-[var(--cf-border-default)] bg-[var(--cf-surface-1)]/40 p-4 text-center">
            <img
              src="/empty-timeline.jpg"
              alt=""
              className="mx-auto mb-3 w-full max-w-[200px] rounded-[8px] object-cover opacity-90 hidden dark:block"
              onError={(e) => { e.currentTarget.style.display = "none"; }}
            />
            <p className="text-[12px] text-muted-foreground">No timed blocks yet today</p>
          </div>
          {endOfDayMarker}
        </div>
      ) : (
        <div className="space-y-1">
          {entries.entries.map((item, idx) => (
            <div key={item.id}>
              {idx === nowInsertIndex && nowMarker}
              {item.kind === "free" ? (
                <div className="py-1.5">
                  <button
                    type="button"
                    onClick={() => onPickFreeSlot?.(item.startTime, item.endTime)}
                    aria-label={`Add task in free slot ${item.startTime} to ${item.endTime}`}
                    className="w-full flex items-center justify-between gap-2 rounded-[8px] border border-dashed border-[var(--cf-border-default)] bg-transparent px-3 py-1.5 text-[11px] text-muted-foreground hover:border-[var(--cf-mint-border)] hover:text-foreground transition-colors duration-150"
                  >
                    <span dir="ltr" className="font-mono tabular-nums">
                      Free · {item.startTime}–{item.endTime}
                    </span>
                    <Plus className="h-3 w-3 text-[var(--cf-mint)] shrink-0" />
                  </button>
                </div>
              ) : (
                <div className="relative py-2.5">
                  <span
                    className={`hidden lg:block absolute -start-[24px] top-[15px] h-[7px] w-[7px] rounded-full ring-2 ring-background ${
                      item.hasConflict
                        ? "bg-[var(--cf-amber)]"
                        : item.id === upNextId
                        ? "bg-[var(--cf-mint)]"
                        : "bg-[var(--cf-border-strong)]"
                    }`}
                    aria-hidden="true"
                  />
                  <div
                    dir="ltr"
                    className={`font-mono text-[11px] tabular-nums ${
                      item.hasConflict
                        ? "text-[var(--cf-amber)]"
                        : item.id === upNextId
                        ? "text-[var(--cf-mint)]"
                        : "text-muted-foreground"
                    }`}
                  >
                    {item.startTime} – {item.endTime}
                    {item.hasConflict
                      ? " · Overlap"
                      : item.id === upNextId
                      ? " · Up next"
                      : item.kind === "weekly"
                      ? " · Weekly"
                      : item.kind === "event"
                      ? " · Event"
                      : ""}
                  </div>
                  <p
                    className={`mt-0.5 text-[13px] font-medium truncate ${
                      item.completed ? "line-through text-muted-foreground" : "text-foreground"
                    }`}
                  >
                    {item.title}
                  </p>
                  {item.hasConflict && item.conflictTitles?.length > 0 && (
                    <p className="mt-0.5 text-[11px] text-[var(--cf-amber)]/90 truncate">
                      with {item.conflictTitles.join(", ")}
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
          {nowInsertIndex === entries.entries.length && nowMarker}
          {endOfDayMarker}
        </div>
      )}
    </section>
  );
}
