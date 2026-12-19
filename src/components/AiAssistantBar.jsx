import { useState } from "react";
import { Sparkles, Loader2, ArrowRight } from "lucide-react";
import { AiService } from "@/services/AiService";
import { useAppStore } from "@/store/useAppStore";
import toast from "react-hot-toast";

export default function AiAssistantBar() {
  const { addTaskToToday } = useAppStore();
  const [input, setInput] = useState("");
  const [parsing, setParsing] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestionData, setSuggestionData] = useState(null);

  const handleNaturalAdd = async (e) => {
    e.preventDefault();
    if (!input.trim() || parsing) return;
    setParsing(true);
    try {
      const parsed = await AiService.parseNaturalTask(input.trim(), new Date().toDateString());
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
      setInput("");
      toast.success(`Added: ${parsed.title}${parsed.start_time ? ` (${parsed.start_time})` : ""}`);
    } catch (err) {
      toast.error(err.message || "Could not parse task");
    } finally {
      setParsing(false);
    }
  };

  const handleSuggestToday = async () => {
    if (suggesting) return;
    setSuggesting(true);
    try {
      const data = await AiService.suggestToday(new Date().toDateString());
      setSuggestionData(data);
    } catch (err) {
      toast.error(err.message || "Could not fetch suggestions");
    } finally {
      setSuggesting(false);
    }
  };

  return (
    <div className="mb-6 rounded-2xl border border-border bg-card p-4 space-y-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <form onSubmit={handleNaturalAdd} className="relative flex-1">
          <Sparkles className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary" />
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Natural language task (e.g. Review PR at 14:30 for 45 mins urgent)..."
            className="w-full rounded-xl border border-border bg-background pl-9 pr-10 py-2 text-sm outline-none focus:border-primary"
          />
          <button
            type="submit"
            disabled={parsing}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-muted-foreground hover:text-foreground"
            title="Add with AI"
          >
            {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          </button>
        </form>
        <button
          type="button"
          onClick={handleSuggestToday}
          disabled={suggesting}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground hover:bg-secondary/80 transition-colors shrink-0"
        >
          {suggesting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-primary" />}
          Suggest Today
        </button>
      </div>

      {suggestionData && (
        <div className="rounded-xl border border-border bg-background/70 p-3 text-sm space-y-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Free time today: {suggestionData.free_minutes} min</span>
            <span>{suggestionData.ai_used ? "Gemini AI" : "Smart Planner"}</span>
          </div>
          <p className="text-foreground leading-relaxed">{suggestionData.explanation}</p>
          {suggestionData.suggestions?.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {suggestionData.suggestions.map((s) => (
                <span
                  key={s.id}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
                >
                  {s.title}
                  {s.recommended_slot ? ` (${s.recommended_slot})` : ""}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
