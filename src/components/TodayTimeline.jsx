import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CalendarDays, Clock, X } from "lucide-react";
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
  freeMinutes,
  onPickFreeSlot,
  onBlockFreeSlot,
}) {
  const [nowMin, setNowMin] = useState(getNowMinutes);
  const [blockingSlotId, setBlockingSlotId] = useState(null);
  const [blockTitle, setBlockTitle] = useState("");

  useEffect(() => {
    const id = window.setInterval(() => setNowMin(getNowMinutes()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const timeline = useMemo(
    () => buildDayTimeline({ tasks, weeklyBlocks, calendarEvents }),
    [tasks, weeklyBlocks, calendarEvents]
  );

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
  const shownFree = typeof freeMinutes === "number" ? freeMinutes : entries.totalFree;
  const freeLabel = shownFree > 0 ? `${formatDurationShort(shownFree)} free` : "No gaps";

  const nowLabel = formatMinutesToTime(nowMin);
  const nowInsertIndex = useMemo(() => {
    const idx = entries.entries.findIndex((item) => item.startMin > nowMin);
    return idx === -1 ? entries.entries.length : idx;
  }, [entries.entries, nowMin]);

  const activeId = useMemo(() => {
    const running = timeline.find((item) => item.startMin <= nowMin && item.endMin > nowMin && !item.completed);
    if (running) return running.id;
    const next = timeline.find((item) => item.endMin > nowMin && !item.completed);
    return next?.id || null;
  }, [timeline, nowMin]);

  const nowMarker = (
    <div
      key="now-marker"
      aria-label={`Current time ${nowLabel}`}
      className="relative flex items-center gap-2 ps-6 text-[11.5px] py-0.5"
    >
      <span
        aria-hidden="true"
        className="absolute start-[2px] h-2.5 w-2.5 rounded-full bg-[#c084fc] shadow-[0_0_12px_2px_rgba(168,85,247,0.85)] ring-[3px] ring-[#a855f7]/25"
      />
      <b dir="ltr" className="text-foreground font-semibold tabular-nums">{nowLabel}</b>
      <span className="rounded-[6px] border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-1.5 py-0.5 text-[10.5px] font-medium text-[#6d28d9] dark:text-[#ddd6fe]">
        Now
      </span>
      <span
        className="flex-1 h-[1.5px] bg-gradient-to-r rtl:bg-gradient-to-l from-[#a855f7]/80 to-transparent"
      />
    </div>
  );

  const endOfDayMarker = (
    <div className="relative flex items-center ps-6 pt-0.5">
      <span
        aria-hidden="true"
        className="absolute start-[3px] h-2 w-2 rounded-full border border-black/25 dark:border-white/30 bg-background dark:bg-[#0e0c15]"
      />
      <span dir="ltr" className="text-[11px] text-muted-foreground tabular-nums">
        {entries.endOfDayLabel} · End of day
      </span>
    </div>
  );

  return (
    <section
      aria-label="Timeline"
      className="cf-glass rounded-[20px] w-full p-4 flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-black/[0.06] dark:border-white/[0.07]">
        <h2 className="text-[14px] font-semibold text-foreground">Timeline</h2>
        {conflictCount > 0 ? (
          <span dir="ltr" className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--cf-conflict)] tabular-nums">
            <AlertTriangle className="h-3.5 w-3.5" />
            {conflictCount} overlap{conflictCount > 1 ? "s" : ""}
          </span>
        ) : (
          <span dir="ltr" className="text-[11.5px] text-muted-foreground tabular-nums">
            {freeLabel}
          </span>
        )}
      </div>

      {entries.entries.length === 0 ? (
        <div className="relative flex flex-col gap-2.5">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-3 bottom-3 start-[6.5px] w-px bg-black/10 dark:bg-white/[0.11]"
          />
          {nowMarker}
          <div className="relative ps-6">
            <div className="rounded-[14px] border border-dashed border-[#171420]/15 dark:border-white/[0.14] bg-black/[0.015] dark:bg-white/[0.02] p-4 text-center">
              <p className="text-[11.5px] text-muted-foreground">No timed blocks yet today</p>
            </div>
          </div>
          {endOfDayMarker}
        </div>
      ) : (
        <div className="relative flex flex-col gap-2.5">
          {/* Vertical timeline rail matching Image 3 */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-4 bottom-3 start-[6.5px] w-px bg-gradient-to-b from-black/15 via-black/10 to-transparent dark:from-white/[0.16] dark:via-white/[0.10] dark:to-transparent"
          />
          {entries.entries.map((item, idx) => {
            const isActive = item.id === activeId;
            return (
              <div key={item.id} className="flex flex-col gap-2.5">
                {idx === nowInsertIndex && nowMarker}
                {item.kind === "free" ? (
                  <div className="relative ps-6">
                    <span
                      aria-hidden="true"
                      className="absolute start-[3px] top-4 h-2 w-2 rounded-full border border-black/25 dark:border-white/30 bg-background dark:bg-[#0e0c15]"
                    />
                    <div className="rounded-[14px] border border-dashed border-[#171420]/18 dark:border-white/[0.16] bg-black/[0.015] dark:bg-white/[0.02] px-3.5 py-2.5">
                      <div dir="ltr" className="text-[12px]">
                        <b className="text-foreground font-semibold">Free</b>{" "}
                        <span className="text-[11.5px] text-muted-foreground tabular-nums ms-1">
                          {item.startTime} – {item.endTime}
                        </span>
                      </div>
                      {blockingSlotId === item.id ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const clean = blockTitle.trim() || "Focus block";
                            onBlockFreeSlot?.(item.startTime, item.endTime, clean);
                            setBlockTitle("");
                            setBlockingSlotId(null);
                          }}
                          className="mt-2 flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={blockTitle}
                            onChange={(e) => setBlockTitle(e.target.value)}
                            placeholder="Focus block"
                            className="flex-1 min-w-0 h-7 rounded-[8px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-2)] px-2 text-[11.5px] text-foreground placeholder:text-muted-foreground/70 outline-none focus:border-[var(--cf-mint-border)]"
                          />
                          <button
                            type="submit"
                            className="h-7 rounded-[8px] bg-[#8B5CF6] px-2.5 text-[11px] font-semibold text-white hover:opacity-90 active:scale-[0.96] shrink-0"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setBlockTitle("");
                              setBlockingSlotId(null);
                            }}
                            aria-label="Cancel block time"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-muted-foreground hover:text-foreground shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center gap-3.5 mt-1">
                          <button
                            type="button"
                            onClick={() => onPickFreeSlot?.(item.startTime, item.endTime)}
                            className="h-7 text-[11.5px] text-muted-foreground hover:text-foreground transition-colors"
                          >
                            + Add task
                          </button>
                          {onBlockFreeSlot && (
                            <button
                              type="button"
                              onClick={() => {
                                setBlockTitle("");
                                setBlockingSlotId(item.id);
                              }}
                              className="h-7 text-[11.5px] text-muted-foreground hover:text-foreground transition-colors"
                            >
                              + Block time
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="relative ps-6">
                    {/* Timeline node dot */}
                    <span
                      aria-hidden="true"
                      className={`absolute rounded-full ${
                        isActive
                          ? "start-[1.5px] top-4 h-3 w-3 bg-[#e9d5ff] shadow-[0_0_16px_4px_rgba(168,85,247,0.82)] ring-[3px] ring-[#a855f7]/35"
                          : item.hasConflict
                          ? "start-[2.5px] top-4 h-2.5 w-2.5 bg-[var(--cf-conflict)] shadow-[0_0_8px_rgba(244,63,94,0.65)]"
                          : "start-[2.5px] top-4 h-2.5 w-2.5 bg-[#a855f7] shadow-[0_0_8px_rgba(168,85,247,0.5)]"
                      }`}
                    />
                    <div
                      className={`cf-glass rounded-[14px] px-3.5 py-2.5 ${
                        item.hasConflict
                          ? "border-[var(--cf-conflict-border)] bg-[var(--cf-conflict-soft)]"
                          : isActive
                          ? "cf-timeline-active"
                          : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div dir="ltr" className="flex items-center gap-2 text-[11px] text-muted-foreground tabular-nums">
                            <span>{item.startTime} – {item.endTime}</span>
                            <span
                              className={`rounded-[7px] px-1.5 py-[1px] text-[10px] font-medium ${
                                item.hasConflict
                                  ? "bg-[var(--cf-conflict-soft)] text-[var(--cf-conflict)]"
                                  : "bg-[#8B5CF6]/20 text-[#6d28d9] dark:text-[#d8b4fe]"
                              }`}
                            >
                              {item.hasConflict
                                ? "Overlap"
                                : isActive
                                ? "Active"
                                : item.kind === "weekly"
                                ? "Weekly"
                                : item.kind === "event"
                                ? "Event"
                                : "Task"}
                            </span>
                          </div>
                          <div
                            dir="auto"
                            className={`mt-1 text-start text-[13px] font-semibold truncate ${
                              item.completed ? "line-through text-muted-foreground" : "text-foreground"
                            }`}
                          >
                            {item.title}
                          </div>
                        </div>
                        {item.kind === "event" ? (
                          <CalendarDays className={`w-4 h-4 shrink-0 mt-0.5 ${isActive ? "text-[#d8b4fe]" : "text-muted-foreground/55"}`} strokeWidth={1.6} />
                        ) : (
                          <Clock className={`w-4 h-4 shrink-0 mt-0.5 ${isActive ? "text-[#d8b4fe]" : "text-muted-foreground/55"}`} strokeWidth={1.6} />
                        )}
                      </div>
                      {item.hasConflict && item.conflictTitles?.length > 0 && (
                        <p className="mt-1 text-[10.5px] text-[var(--cf-conflict)] truncate">
                          with {item.conflictTitles.join(", ")}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {nowInsertIndex === entries.entries.length && nowMarker}
          {endOfDayMarker}
        </div>
      )}
    </section>
  );
}
