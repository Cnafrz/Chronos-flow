import { useEffect, useRef, useState } from "react";
import { Loader2, Plus, RefreshCw, X } from "lucide-react";
import { AiService } from "@/services/AiService";
import { useAppStore } from "@/store/useAppStore";
import { formatShortcut } from "@/lib/platform";
import toast from "react-hot-toast";

const NATURAL_PATTERN =
  /(\b\d{1,2}:\d{2}\b|\d{1,2}\s*(?:تا|to|-|–)\s*\d{1,2}|[۰-۹]|\b\d+\s*(?:min|mins|minute|minutes|m|h|hr|hour|hours|am|pm)\b|دقیقه|ساعت|ربع|نیم|شنبه|جمعه|فردا|امروز|امشب|صبح|ظهر|عصر|شب|بعدازظهر|urgent|important|asap|فوری|مهم(?:\s|$)|مهمونی|مهمانی|جلسه|میتینگ|قرار|دکتر|کلاس|تولد|شام|ناهار|امتحان|سفر|هر(?:\s|$)|هفتگی|weekly|every|tomorrow|tonight|today|morning|afternoon|evening|night|meeting|party|dinner|lunch|appointment|monday|tuesday|wednesday|thursday|friday|saturday|sunday)/i;

function parseSlotRange(slotStr) {
  if (!slotStr || typeof slotStr !== "string") return { startTime: null, endTime: null };
  const match = slotStr.match(/(\d{1,2}:\d{2})\s*[–-]\s*(\d{1,2}:\d{2})/);
  if (!match) {
    const single = slotStr.match(/(\d{1,2}:\d{2})/);
    return { startTime: single ? single[1].padStart(5, "0") : null, endTime: null };
  }
  return {
    startTime: match[1].padStart(5, "0"),
    endTime: match[2].padStart(5, "0"),
  };
}

function formatFreeTotal(mins) {
  if (!mins || mins <= 0) return "0m";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

export default function UnifiedCommandBar({
  prefill = "",
  onPrefillConsumed,
  freeSlots = [],
  freeMinutes = 0,
  totalFreeMinutes = 0,
  dayEndLabel = "00:00",
  smartSuggestions = [],
}) {
  const { addTaskToToday, addCalendarEvent, addWeeklyTask, updateWeeklyTask } = useAppStore();
  const [value, setValue] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestionOffset, setSuggestionOffset] = useState(0);
  const inputRef = useRef(null);
  const shortcutLabel = formatShortcut("K");

  useEffect(() => {
    if (prefill) {
      setValue(prefill);
      inputRef.current?.focus();
      onPrefillConsumed?.();
    }
  }, [prefill, onPrefillConsumed]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const text = value.trim();
    if (!text || submitting) return;

    if (!NATURAL_PATTERN.test(text)) {
      addTaskToToday(text);
      setValue("");
      return;
    }

    setSubmitting(true);
    try {
      const parsed = await AiService.parseNaturalTask(text, new Date().toDateString());
      if (parsed.destination === "calendar_event") {
        addCalendarEvent({
          title: parsed.title,
          date: parsed.date,
          startDate: parsed.date,
          endDate: parsed.date,
          startTime: parsed.start_time,
          endTime: parsed.end_time,
          allDay: !parsed.start_time,
        });
        toast.success(
          `Added to Calendar: ${parsed.title}${parsed.start_time ? ` (${parsed.start_time}${parsed.end_time ? `–${parsed.end_time}` : ""})` : ""}`
        );
      } else if (parsed.destination === "weekly" && parsed.day_of_week) {
        addWeeklyTask(parsed.day_of_week);
        // Immediately patch the newly created weekly task with parsed details
        const latest = useAppStore.getState().tasks.slice(-1)[0];
        if (latest) {
          updateWeeklyTask(latest.id, {
            title: parsed.title,
            startTime: parsed.start_time || "09:00",
            endTime: parsed.end_time || "10:00",
            duration: parsed.duration || null,
            category: parsed.category || null,
          });
        }
        toast.success(`Added to Weekly (${parsed.day_of_week}): ${parsed.title}`);
      } else {
        addTaskToToday(parsed.title, {
          source: "ai",
          date: parsed.date,
          startTime: parsed.start_time,
          endTime: parsed.end_time,
          duration: parsed.duration,
          category: parsed.category,
          priority: parsed.priority,
          is_focus: parsed.is_focus,
        });
        toast.success(
          `Added to Today: ${parsed.title}${parsed.start_time ? ` (${parsed.start_time}${parsed.end_time ? `–${parsed.end_time}` : ""})` : ""}`
        );
      }
      setValue("");
    } catch {
      addTaskToToday(text);
      setValue("");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleSuggest = () => {
    setSuggestOpen((prev) => !prev);
    setSuggestionOffset(0);
  };

  const handleRerollSuggestions = () => {
    if (smartSuggestions.length > 2) {
      setSuggestionOffset((prev) => (prev + 2) % smartSuggestions.length);
    }
  };

  const handleCloseSuggestions = () => {
    setSuggestOpen(false);
    setSuggestionOffset(0);
  };

  const handleAcceptSuggestion = (suggestion) => {
    const { startTime, endTime } = parseSlotRange(suggestion.recommended_slot);
    addTaskToToday(suggestion.title, {
      source: "flexible",
      templateId: suggestion.templateId,
      startTime,
      endTime,
      duration: suggestion.duration || null,
      category: suggestion.category || null,
    });
    toast.success(
      `Added to Today: ${suggestion.title}${startTime ? ` (${startTime}${endTime ? `–${endTime}` : ""})` : ""}`
    );
  };

  const visibleSuggestions =
    smartSuggestions.length <= 2
      ? smartSuggestions
      : [
          smartSuggestions[suggestionOffset % smartSuggestions.length],
          smartSuggestions[(suggestionOffset + 1) % smartSuggestions.length],
        ];

  return (
    <section aria-label="Quick add and AI suggestions">
      <div className="flex items-center justify-between gap-2 mb-2">
        <h2 className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
          <Plus className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.75} />
          <span>Quick add</span>
        </h2>
        <button
          type="button"
          onClick={handleToggleSuggest}
          className="inline-flex h-7 items-center gap-1.5 rounded-[7px] px-2 text-[12px] font-medium text-muted-foreground hover:text-foreground hover:bg-[var(--cf-surface-1)] transition-colors duration-150"
        >
          <span className="tabular-nums">
            {freeMinutes > 0
              ? `${formatFreeTotal(freeMinutes)} left · Suggest`
              : "Suggest"}
          </span>
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2.5 rounded-[10px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-2 ps-3.5 focus-within:border-[var(--cf-mint-border)] transition-colors duration-150"
      >
        <input
          ref={inputRef}
          type="text"
          dir="auto"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Code review at 14:30 for 45m"
          style={{ unicodeBidi: "plaintext" }}
          aria-label="Add task or natural language command"
          className="flex-1 min-w-0 bg-transparent text-[16px] sm:text-[14px] text-foreground placeholder:text-muted-foreground/70 outline-none"
        />
        {shortcutLabel && (
          <kbd
            dir="ltr"
            className="hidden sm:inline-flex font-mono text-[10px] text-muted-foreground border border-[var(--cf-border-default)] bg-[var(--cf-surface-2)] rounded-[5px] px-1.5 py-0.5 shrink-0"
          >
            {shortcutLabel}
          </kbd>
        )}
        <button
          type="submit"
          disabled={submitting || !value.trim()}
          className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-[var(--cf-mint)] px-3.5 text-[13px] font-semibold text-[var(--cf-mint-ink)] hover:opacity-90 active:scale-[0.98] transition-[opacity,transform] duration-150 disabled:opacity-45 shrink-0"
        >
          {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
          <span>Add</span>
        </button>
      </form>

      {suggestOpen && (
        <div className="mt-3 rounded-[12px] border border-[var(--cf-border-subtle)] bg-[var(--cf-surface-1)]/75 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
              {freeSlots.length > 0
                ? `${formatFreeTotal(freeMinutes)} left · ${formatFreeTotal(totalFreeMinutes)} total free today`
                : `No open slots left before ${dayEndLabel} · ${formatFreeTotal(totalFreeMinutes)} total today`}
            </span>
            <div className="flex items-center gap-1">
              {smartSuggestions.length > 2 && (
                <button
                  type="button"
                  onClick={handleRerollSuggestions}
                  aria-label="Reroll suggestions"
                  title="Reroll suggestions"
                  className="inline-flex h-6 items-center gap-1 rounded-[6px] px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-[var(--cf-surface-2)] transition-colors duration-150"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Reroll</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleCloseSuggestions}
                aria-label="Close suggestions"
                title="Close suggestions"
                className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-muted-foreground hover:text-foreground hover:bg-[var(--cf-surface-2)] transition-colors duration-150"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {freeSlots.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {freeSlots.slice(0, 4).map((slot) => (
                <button
                  key={`${slot.start}-${slot.end}`}
                  type="button"
                  onClick={() => {
                    setValue(`at ${slot.start}–${slot.end} `);
                    inputRef.current?.focus();
                  }}
                  dir="ltr"
                  className="inline-flex items-center gap-1.5 rounded-[6px] border border-dashed border-[var(--cf-border-default)] bg-transparent px-2 py-1 font-mono text-[11px] text-muted-foreground hover:border-[var(--cf-mint-border)] hover:text-foreground transition-colors duration-150 tabular-nums"
                >
                  <span>{slot.start}–{slot.end}</span>
                  <span className="text-[10px] opacity-70">{formatFreeTotal(slot.minutes)}</span>
                </button>
              ))}
            </div>
          )}

          {visibleSuggestions.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {visibleSuggestions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleAcceptSuggestion(s)}
                  className="group text-start rounded-[10px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-3 flex flex-col gap-1.5 hover:border-[var(--cf-mint-border)] hover:bg-[var(--cf-surface-2)]/70 active:scale-[0.99] transition-[border-color,background-color,transform] duration-150"
                >
                  <div className="flex w-full items-center justify-between text-[11px] font-mono tabular-nums text-muted-foreground">
                    <span dir="ltr">{s.recommended_slot}</span>
                    <span className="inline-flex items-center gap-1.5">
                      {s.duration && <span dir="ltr">{s.duration}m</span>}
                      <Plus className="w-3 h-3 text-[var(--cf-mint)] opacity-70 group-hover:opacity-100 transition-opacity" />
                    </span>
                  </div>
                  <p className="text-[13px] font-medium text-foreground truncate">{s.title}</p>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-[12px] text-muted-foreground py-1">
              {freeSlots.length === 0
                ? "No remaining gaps match your flexible templates today"
                : "No unscheduled flexible templates fit your remaining gaps"}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
