import { useEffect, useRef, useState } from "react";
import { Loader2, Plus, Sparkles } from "lucide-react";
import { AiService } from "@/services/AiService";
import { useAppStore } from "@/store/useAppStore";
import toast from "react-hot-toast";

const NATURAL_PATTERN =
  /(\b\d{1,2}:\d{2}\b|\d{1,2}\s*(?:تا|to|-|–)\s*\d{1,2}|[۰-۹]|\b\d+\s*(?:min|mins|minute|minutes|m|h|hr|hour|hours|am|pm)\b|دقیقه|ساعت|ربع|نیم|شنبه|جمعه|فردا|امروز|امشب|صبح|ظهر|عصر|شب|بعدازظهر|urgent|important|asap|فوری|مهم(?:\s|$)|مهمونی|مهمانی|جلسه|میتینگ|قرار|دکتر|کلاس|تولد|شام|ناهار|امتحان|سفر|هر(?:\s|$)|هفتگی|weekly|every|tomorrow|tonight|today|morning|afternoon|evening|night|meeting|party|dinner|lunch|appointment|monday|tuesday|wednesday|thursday|friday|saturday|sunday)/i;

function getShortcutLabel() {
  if (typeof navigator === "undefined") return "Ctrl K";
  const ua = navigator.userAgent || "";
  const isApple = /Mac|iPhone|iPad|iPod/i.test(ua) && !/Android|Windows/i.test(ua);
  return isApple ? "⌘K" : "Ctrl K";
}

export default function UnifiedCommandBar({ prefill = "", onPrefillConsumed }) {
  const { addTaskToToday, addCalendarEvent, addWeeklyTask, updateWeeklyTask } = useAppStore();
  const [value, setValue] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestionData, setSuggestionData] = useState(null);
  const inputRef = useRef(null);
  const shortcutLabel = getShortcutLabel();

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

  const handleSuggestToday = async () => {
    if (suggesting) return;
    setSuggesting(true);
    try {
      const data = await AiService.suggestToday(new Date().toDateString());
      setSuggestionData(data);
    } catch (err) {
      toast.error(err.message || "Could not load suggestions");
    } finally {
      setSuggesting(false);
    }
  };

  return (
    <section aria-label="Quick add and AI suggestions">
      <div className="flex items-center justify-between gap-2 mb-2">
        <h2 className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground">
          <Sparkles className="w-3.5 h-3.5 text-muted-foreground" />
          <span>Quick add</span>
        </h2>
        <button
          type="button"
          onClick={handleSuggestToday}
          disabled={suggesting}
          className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] px-2.5 py-1 text-[12px] font-medium text-muted-foreground hover:text-foreground hover:border-[var(--cf-border-strong)] transition-colors disabled:opacity-55"
        >
          {suggesting && <Loader2 className="w-3 h-3 animate-spin text-[var(--cf-mint)]" />}
          <span>{suggestionData?.free_slots ? `${suggestionData.free_slots.length} free slots` : "Suggest"}</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <div className="flex-1 flex items-center gap-2 rounded-[10px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] px-3 py-2 focus-within:border-[var(--cf-border-strong)] transition-colors">
          <input
            ref={inputRef}
            type="text"
            dir="auto"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Code review at 14:30 for 45m"
            style={{ unicodeBidi: "plaintext" }}
            aria-label="Add task or natural language command"
            className="flex-1 min-w-0 bg-transparent text-[13px] text-foreground placeholder:text-muted-foreground/75 outline-none"
          />
          <kbd
            dir="ltr"
            className="hidden sm:inline-flex font-mono text-[10px] text-muted-foreground border border-[var(--cf-border-subtle)] rounded-[6px] px-1.5 py-0.5 shrink-0"
          >
            {shortcutLabel}
          </kbd>
        </div>
        <button
          type="submit"
          disabled={submitting || !value.trim()}
          className="inline-flex items-center gap-1 rounded-[10px] bg-[var(--cf-mint)] px-3.5 py-2 text-[13px] font-semibold text-[var(--cf-mint-ink)] hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-45 shrink-0"
        >
          {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
          <span>Add</span>
        </button>
      </form>

      {suggestionData?.suggestions?.length > 0 && (
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {suggestionData.suggestions.slice(0, 2).map((s) => (
            <div
              key={s.id}
              className="rounded-[12px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-3 flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-muted-foreground">
                <span dir="ltr">{s.recommended_slot || "Open slot"}</span>
                {s.duration && <span dir="ltr">{s.duration}m</span>}
              </div>
              <p className="text-[13px] font-medium text-foreground truncate">{s.title}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
