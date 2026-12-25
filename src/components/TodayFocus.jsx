import { useEffect, useMemo, useState } from "react";
import { Check, Pause, Play } from "lucide-react";
import { formatDuration } from "@/lib/categories";
import { parseTimeToMinutes } from "@/lib/timeline";
import toast from "react-hot-toast";

const SEGMENTS = 22;
const TIMER_STORAGE_KEY = "cf_focus_timers_v1";

function loadTimers() {
  try {
    const raw = localStorage.getItem(TIMER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveTimers(map) {
  try {
    localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function formatMMSS(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function getScheduledTiming(item, nowMin) {
  const startMin = parseTimeToMinutes(item.startTime);
  const endMin =
    parseTimeToMinutes(item.endTime) ??
    (startMin !== null && item.duration ? startMin + Number(item.duration) : null);

  if (startMin !== null && endMin !== null && endMin > startMin) {
    const total = endMin - startMin;
    const isNow = nowMin >= startMin && nowMin < endMin;
    const remaining = isNow ? Math.max(1, endMin - nowMin) : total;
    const elapsedMin = isNow ? Math.max(0, nowMin - startMin) : nowMin >= endMin ? total : 0;
    const elapsedRatio = Math.min(1, Math.max(0, elapsedMin / total));
    return {
      isScheduled: true,
      display: String(remaining),
      elapsedMin,
      totalMin: total,
      subLabel: isNow ? "min left" : "min block",
      isNow,
      timeText: `${item.startTime}–${item.endTime || ""}`,
      filledSegments: isNow
        ? Math.max(1, Math.round(elapsedRatio * SEGMENTS))
        : nowMin >= endMin
        ? SEGMENTS
        : 0,
    };
  }
  return null;
}

export default function TodayFocus({ items = [], onToggle, onExtend }) {
  const [nowTs, setNowTs] = useState(() => Date.now());
  const [timers, setTimers] = useState(loadTimers);
  const [selectedId, setSelectedId] = useState(null);

  const primary = useMemo(() => {
    if (!items.length) return null;
    if (selectedId) {
      const found = items.find((i) => i.id === selectedId);
      if (found) return found;
    }
    return items[0];
  }, [items, selectedId]);

  const secondary = useMemo(() => {
    const others = items.filter((i) => i.id !== primary?.id);
    return [others[0] || null, others[1] || null];
  }, [items, primary]);

  const nowMin = useMemo(() => {
    const d = new Date(nowTs);
    return d.getHours() * 60 + d.getMinutes();
  }, [nowTs]);

  const scheduled = primary ? getScheduledTiming(primary, nowMin) : null;
  const activeTimer = primary && !scheduled ? timers[primary.id] || null : null;
  const isRunning = Boolean(activeTimer?.running);

  // Tick every 1s when a manual focus timer is running; otherwise every 30s for scheduled blocks
  useEffect(() => {
    const intervalMs = isRunning ? 1000 : 30000;
    const id = window.setInterval(() => setNowTs(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [isRunning]);

  const durationMin = Math.max(1, Number(primary?.duration) || 30);
  const totalSec = durationMin * 60;

  const manualElapsedSec = useMemo(() => {
    if (!activeTimer) return 0;
    const base = Number(activeTimer.elapsedSec) || 0;
    if (!activeTimer.running || !activeTimer.startedAt) return base;
    return Math.min(totalSec, base + Math.max(0, Math.floor((nowTs - activeTimer.startedAt) / 1000)));
  }, [activeTimer, nowTs, totalSec]);

  // Auto-stop and notify when a manual timer hits 00:00
  useEffect(() => {
    if (!primary || scheduled || !isRunning) return;
    if (manualElapsedSec >= totalSec) {
      setTimers((prev) => {
        const next = {
          ...prev,
          [primary.id]: { running: false, elapsedSec: totalSec, startedAt: null },
        };
        saveTimers(next);
        return next;
      });
      toast.success(`Focus complete: ${primary.title}`);
    }
  }, [primary, scheduled, isRunning, manualElapsedSec, totalSec]);

  const toggleTimer = () => {
    if (!primary || scheduled) return;
    setTimers((prev) => {
      const cur = prev[primary.id] || { running: false, elapsedSec: 0, startedAt: null };
      let nextEntry;
      if (cur.running) {
        const added = cur.startedAt ? Math.max(0, Math.floor((Date.now() - cur.startedAt) / 1000)) : 0;
        nextEntry = { running: false, elapsedSec: Math.min(totalSec, (cur.elapsedSec || 0) + added), startedAt: null };
      } else {
        const resetIfDone = (cur.elapsedSec || 0) >= totalSec ? 0 : cur.elapsedSec || 0;
        nextEntry = { running: true, elapsedSec: resetIfDone, startedAt: Date.now() };
      }
      const next = { ...prev, [primary.id]: nextEntry };
      saveTimers(next);
      return next;
    });
    setNowTs(Date.now());
  };

  const handleDone = (id) => {
    setTimers((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      saveTimers(next);
      return next;
    });
    onToggle?.(id);
  };

  const handleExtend = () => {
    if (!primary || primary.type === "calendar_event" || !onExtend) return;
    onExtend(primary, 10);
    toast.success("+10 min added");
  };

  const timing = useMemo(() => {
    if (!primary) return null;
    if (scheduled) return scheduled;
    const remSec = Math.max(0, totalSec - manualElapsedSec);
    const ratio = totalSec > 0 ? Math.min(1, manualElapsedSec / totalSec) : 0;
    const filled = manualElapsedSec === 0 ? 0 : Math.max(1, Math.round(ratio * SEGMENTS));
    return {
      isScheduled: false,
      display: isRunning || manualElapsedSec > 0 ? formatMMSS(remSec) : String(durationMin),
      elapsedMin: Math.floor(manualElapsedSec / 60),
      totalMin: durationMin,
      subLabel: isRunning ? "remaining" : manualElapsedSec > 0 ? "paused" : "min",
      isNow: isRunning,
      timeText: formatDuration(durationMin),
      filledSegments: filled,
    };
  }, [primary, scheduled, totalSec, manualElapsedSec, isRunning, durationMin]);

  return (
    <section aria-label="Today's Focus" className="space-y-2.5">
      <div className="flex items-center justify-between px-0.5">
        <h2 className="text-[12.5px] font-semibold text-foreground">Focus</h2>
        <span dir="ltr" className="text-[11px] text-muted-foreground tabular-nums">
          {items.length} / 3
        </span>
      </div>

      {primary ? (
        <article className="cf-glass cf-hero rounded-[16px] flex flex-wrap sm:flex-nowrap items-center gap-4 sm:gap-5 px-5 py-3.5">
          <div className="text-center shrink-0 min-w-[74px]">
            <div
              dir="ltr"
              className={`font-semibold leading-[1.0] tracking-[-0.03em] text-foreground tabular-nums ${
                !timing.isScheduled && (isRunning || manualElapsedSec > 0)
                  ? "text-[30px] sm:text-[34px]"
                  : "text-[40px] sm:text-[44px]"
              }`}
            >
              {timing.display}
            </div>
            <div className="text-[11px] text-muted-foreground mt-1">{timing.subLabel}</div>
          </div>

          <div className="flex-1 min-w-[150px]">
            <div dir="ltr" className="text-[11px] text-muted-foreground tabular-nums text-left">
              {timing.isScheduled
                ? `${timing.isNow ? "Now · " : ""}${timing.timeText}`
                : `${timing.isNow ? "Running · " : ""}${timing.timeText}`}
              {primary.category ? ` · ${primary.category.charAt(0).toUpperCase() + primary.category.slice(1)}` : ""}
            </div>
            <h2 dir="auto" className="text-left text-[16px] font-semibold tracking-[-0.015em] text-foreground mt-0.5 mb-2 line-clamp-1">
              {primary.title}
            </h2>
            <div
              role="img"
              aria-label={`${timing.elapsedMin} of ${timing.totalMin} minutes elapsed`}
              className="flex gap-[3px] h-[6px]"
            >
              {Array.from({ length: SEGMENTS }).map((_, i) => (
                <div
                  key={i}
                  className={`flex-1 rounded-full transition-colors duration-200 ${
                    i < timing.filledSegments
                      ? "bg-[#7C3AED] dark:bg-[#a78bfa]"
                      : "bg-black/10 dark:bg-white/[0.11]"
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 ms-auto">
            {!timing.isScheduled && (
              <button
                type="button"
                onClick={toggleTimer}
                aria-label={isRunning ? "Pause focus timer" : "Start focus timer"}
                className="cf-pill h-[34px] px-3 inline-flex items-center gap-1.5 text-[12px] font-medium"
              >
                {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isRunning ? "Pause" : manualElapsedSec > 0 ? "Resume" : "Start"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleDone(primary.id)}
              className="cf-pill cf-pill-white h-[34px] px-4 text-[12.5px]"
            >
              Done
            </button>
            {onExtend && primary.type !== "calendar_event" && (
              <button
                type="button"
                onClick={handleExtend}
                className="cf-pill h-[34px] px-3 text-[12px] tabular-nums"
              >
                +10 min
              </button>
            )}
          </div>
        </article>
      ) : (
        <div className="rounded-[16px] border border-dashed border-[#171420]/15 dark:border-white/[0.14] px-5 py-4 text-[12px] text-muted-foreground">
          01 &nbsp; Empty slot · Tap ☆ Focus on a task
        </div>
      )}

      {/* Compact Secondary Slots */}
      <div className="flex flex-col sm:flex-row gap-2 text-[11.5px] text-muted-foreground">
        {secondary.map((item, idx) => {
          const slotNum = `0${idx + 2}`;
          if (!item) {
            return (
              <div
                key={slotNum}
                className="flex-1 rounded-[12px] border border-dashed border-[#171420]/14 dark:border-white/[0.13] bg-black/[0.015] dark:bg-white/[0.015] px-3.5 py-2.5"
              >
                <span className="tabular-nums opacity-75">{slotNum}</span> &nbsp; Empty slot · Tap ☆ Focus on a task
              </div>
            );
          }

          return (
            <article
              key={item.id}
              role="button"
              tabIndex={0}
              title={`Switch focus to ${item.title}`}
              onClick={() => setSelectedId(item.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedId(item.id);
                }
              }}
              className="cf-glass flex flex-1 items-center gap-2.5 rounded-[12px] px-3.5 py-2 cursor-pointer hover:border-[#8B5CF6]/55 transition-colors"
            >
              <span dir="ltr" className="text-[11px] text-[var(--cf-amber)] tabular-nums shrink-0">
                {slotNum}
              </span>
              <span dir="auto" className="flex-1 min-w-0 truncate text-left text-[12px] font-medium text-foreground">
                {item.title}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDone(item.id);
                }}
                aria-label={`Complete ${item.title}`}
                className="h-5 w-5 rounded-full border border-[var(--cf-border-strong)] hover:border-[var(--cf-mint)] flex items-center justify-center text-transparent hover:text-[var(--cf-mint)] active:scale-[0.9] transition-colors shrink-0"
              >
                <Check className="w-3 h-3" strokeWidth={2.5} />
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
