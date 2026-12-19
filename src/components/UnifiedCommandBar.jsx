import { useEffect, useRef, useState } from "react";
import { Loader2, Plus, Sparkles } from "lucide-react";
import { AiService } from "@/services/AiService";
import { useAppStore } from "@/store/useAppStore";
import toast from "react-hot-toast";

const NATURAL_PATTERN =
  /(\b\d{1,2}:\d{2}\b|\b\d+\s*(?:min|mins|minute|minutes|m|h|hr|hour|hours)\b|دقیقه|ساعت|urgent|important|فوری|مهم)/i;

export default function UnifiedCommandBar() {
  const { addTaskToToday } = useAppStore();
  const [value, setValue] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestionData, setSuggestionData] = useState(null);
  const inputRef = useRef(null);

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
      setValue("");
      toast.success(`Added: ${parsed.title}`);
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
    <section
      aria-label="Chronos AI"
      className="rounded-[16px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-4 mb-5"
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.06em] text-[var(--cf-mint)]">
          <Sparkles className="w-3.5 h-3.5" />
          CHRONOS AI
        </span>
        <button
          type="button"
          onClick={handleSuggestToday}
          disabled={suggesting}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--cf-border-default)] bg-[var(--cf-surface-2)] px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:border-[var(--cf-mint-border)] transition-colors disabled:opacity-55"
        >
          {suggesting && <Loader2 className="w-3 h-3 animate-spin text-[var(--cf-mint)]" />}
          <span>{suggestionData?.free_slots ? `${suggestionData.free_slots.length} free slots` : "Suggest"}</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <div className="flex-1 flex items-center gap-2 rounded-[10px] border border-[var(--cf-border-default)] bg-background px-3 py-2 focus-within:border-[var(--cf-mint-border)] transition-colors">
          <input
            ref={inputRef}
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Code review 14:30 45m  یا  مرور جزوه ۱۶:۰۰"
            aria-label="Add task or natural language command"
            className="flex-1 min-w-0 bg-transparent text-[13px] text-foreground placeholder:text-muted-foreground/70 outline-none"
          />
          <kbd dir="ltr" className="hidden sm:inline-flex text-[10px] text-muted-foreground/70 border border-[var(--cf-border-subtle)] rounded px-1.5 py-0.5">
            ⌘K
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
              className="rounded-[12px] border border-[var(--cf-border-subtle)] bg-[var(--cf-surface-2)] p-3 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between text-[11px] tabular-nums">
                <span className="text-[var(--cf-amber)]">{s.recommended_slot || "Open slot"}</span>
                {s.duration && <span dir="ltr" className="text-muted-foreground">{s.duration}m</span>}
              </div>
              <p className="text-[13px] font-medium text-foreground truncate">{s.title}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
