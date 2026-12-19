import { useMemo, useState } from "react";
import { Flag, Plus, Trash2, TrendingUp, Zap, X } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { TaskService } from "@/services/TaskService";

function parseGoalMeta(goal) {
  let meta = {};
  if (goal.description && typeof goal.description === "string") {
    try {
      const parsed = JSON.parse(goal.description);
      if (parsed && typeof parsed === "object") meta = parsed;
    } catch {
      // plain text description
    }
  }
  const target = Math.max(1, Number(goal.target ?? meta.target ?? 10) || 10);
  const templateId = goal.templateId ?? meta.templateId ?? "";
  const metric = goal.metric ?? meta.metric ?? "completions";
  const period = goal.period ?? meta.period ?? "monthly";
  const manualLogged = Math.max(0, Number(goal.progress ?? 0) || 0);
  return { target, templateId, metric, period, manualLogged };
}

export default function GoalsView() {
  const { goals, templates, tasks, categories, addGoal, deleteGoal } = useAppStore();
  const [form, setForm] = useState(null);

  const enriched = useMemo(
    () =>
      goals.map((goal) => {
        const { target, templateId, metric, period, manualLogged } = parseGoalMeta(goal);
        const tpl = templateId ? templates.find((t) => t.id === templateId) : null;
        const linkedCompleted = templateId
          ? tasks.filter((t) => t.completed && t.templateId === templateId)
          : [];
        const fromTasks =
          metric === "hours"
            ? linkedCompleted.reduce((sum, t) => sum + (t.duration || 0), 0) / 60
            : linkedCompleted.length;
        const value = Math.max(fromTasks, manualLogged);
        const percent = Number.isFinite(value / target)
          ? Math.min(100, Math.round((value / target) * 100))
          : 0;
        const displayTitle = goal.title || tpl?.title || "Untitled goal";
        const catObj = categories.find((c) => c.id === goal.category || c.name === goal.category);
        return {
          ...goal,
          displayTitle,
          target,
          metric,
          period,
          value,
          percent,
          catLabel: catObj?.name || goal.category || "Personal",
          catColor: catObj?.color || "var(--cf-mint)",
        };
      }),
    [goals, templates, tasks, categories]
  );

  const totalSessions = enriched.reduce((sum, g) => sum + Math.round(g.value), 0);
  const totalTargets = enriched.reduce((sum, g) => sum + g.target, 0);
  const avgCompletion = enriched.length
    ? Math.round(enriched.reduce((sum, g) => sum + g.percent, 0) / enriched.length)
    : 0;

  const openNewGoal = () => {
    const firstTpl = templates[0];
    setForm({
      title: firstTpl?.title || "",
      templateId: firstTpl?.id || "",
      category: firstTpl?.category || categories[0]?.id || "",
      target: 10,
      metric: "completions",
      period: "monthly",
      targetDate: "",
    });
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!form) return;
    const tpl = templates.find((t) => t.id === form.templateId);
    const title = (form.title || tpl?.title || "").trim();
    if (!title) return;
    const safeTarget = Math.max(1, Number(form.target) || 1);
    addGoal({
      title,
      category: form.category || tpl?.category || null,
      targetDate: form.targetDate || null,
      progress: 0,
      completed: false,
      description: JSON.stringify({
        templateId: form.templateId || "",
        target: safeTarget,
        metric: form.metric,
        period: form.period,
      }),
    });
    setForm(null);
  };

  const handleLogSession = (goal) => {
    const nextProgress = Math.round(goal.value) + 1;
    const isCompleted = nextProgress >= goal.target;
    const updated = {
      ...goal,
      progress: nextProgress,
      completed: isCompleted,
    };
    useAppStore.setState((s) => ({
      goals: s.goals.map((g) => (g.id === goal.id ? { ...g, progress: nextProgress, completed: isCompleted } : g)),
    }));
    TaskService.saveDocument("goals", updated);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.08em] text-[var(--cf-mint)]">
            LONG-TERM TARGETS
          </p>
          <h1 className="text-[28px] font-semibold tracking-tight text-foreground mt-1">
            Goals
          </h1>
        </div>
        <button
          type="button"
          onClick={openNewGoal}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--cf-mint)] px-4 py-2 text-[13px] font-semibold text-[var(--cf-mint-ink)] hover:opacity-90 active:scale-[0.98] transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Add Goal</span>
        </button>
      </header>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-[14px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground">
              ACTIVE GOALS
            </p>
            <p className="text-[24px] font-semibold text-foreground tabular-nums mt-1">
              {enriched.length}
            </p>
          </div>
          <Flag className="w-5 h-5 text-[var(--cf-mint)]" />
        </div>
        <div className="rounded-[14px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground">
              TOTAL SESSIONS
            </p>
            <p dir="ltr" className="text-[24px] font-semibold text-foreground tabular-nums mt-1">
              {totalSessions} / {totalTargets}
            </p>
          </div>
          <Zap className="w-5 h-5 text-[var(--cf-amber)]" />
        </div>
        <div className="rounded-[14px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground">
              AVG COMPLETION
            </p>
            <p className="text-[24px] font-semibold text-[var(--cf-mint)] tabular-nums mt-1">
              {avgCompletion}%
            </p>
          </div>
          <TrendingUp className="w-5 h-5 text-[var(--cf-mint)]" />
        </div>
      </div>

      {/* Empty State */}
      {!enriched.length && !form && (
        <div className="rounded-[16px] border border-dashed border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] py-14 px-6 text-center space-y-3">
          <p className="text-[15px] font-medium text-foreground">No goals yet</p>
          <p className="text-[13px] text-muted-foreground">
            Create a goal with a target session count or link it to a flexible task template.
          </p>
          <button
            type="button"
            onClick={openNewGoal}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--cf-mint)] px-4 py-2 text-[13px] font-semibold text-[var(--cf-mint-ink)]"
          >
            <Plus className="w-4 h-4" /> Add Goal
          </button>
        </div>
      )}

      {/* Goal Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {enriched.map((goal) => {
          const radius = 32;
          const circumference = 2 * Math.PI * radius;
          const offset = circumference - (goal.percent / 100) * circumference;

          return (
            <article
              key={goal.id}
              className="rounded-[16px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-5 flex flex-col gap-4 group hover:border-[var(--cf-border-strong)] transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 mb-2">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: goal.catColor }}
                    />
                    <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground truncate">
                      {goal.catLabel}
                    </span>
                  </div>
                  <h2 className="text-[16px] font-semibold text-foreground leading-snug line-clamp-2">
                    {goal.displayTitle}
                  </h2>
                  {goal.targetDate && (
                    <p className="text-[12px] text-muted-foreground mt-1 tabular-nums">
                      Due · {goal.targetDate}
                    </p>
                  )}
                </div>

                <div className="relative shrink-0 flex items-center justify-center w-[76px] h-[76px]">
                  <svg className="w-[76px] h-[76px] -rotate-90">
                    <circle
                      className="text-[var(--cf-surface-3)]"
                      strokeWidth="5"
                      stroke="currentColor"
                      fill="transparent"
                      r={radius}
                      cx="38"
                      cy="38"
                    />
                    <circle
                      strokeWidth="5"
                      strokeDasharray={circumference}
                      strokeDashoffset={offset}
                      strokeLinecap="round"
                      stroke={goal.catColor}
                      fill="transparent"
                      r={radius}
                      cx="38"
                      cy="38"
                      className="transition-all duration-300"
                    />
                  </svg>
                  <span className="absolute text-[12px] font-semibold text-foreground tabular-nums">
                    {goal.percent}%
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--cf-border-subtle)] flex items-center justify-between gap-2">
                <span dir="ltr" className="text-[12px] text-muted-foreground tabular-nums">
                  {Math.round(goal.value)} / {goal.target} {goal.metric === "hours" ? "hrs" : "sessions"}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => deleteGoal(goal.id)}
                    aria-label={`Delete ${goal.displayTitle}`}
                    className="rounded-[8px] p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLogSession(goal)}
                    className="rounded-[8px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-2)] px-2.5 py-1 text-[12px] font-medium text-foreground hover:border-[var(--cf-mint-border)] hover:text-[var(--cf-mint)] transition-colors"
                  >
                    + Log session
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Add Goal Modal Card */}
      {form && (
        <form
          onSubmit={handleSave}
          className="max-w-md mx-auto rounded-[16px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-5 space-y-4"
        >
          <div className="flex justify-between items-center">
            <h2 className="font-semibold text-[16px] text-foreground">New goal</h2>
            <button
              type="button"
              onClick={() => setForm(null)}
              aria-label="Cancel"
              className="rounded-[8px] p-1 text-muted-foreground hover:text-foreground hover:bg-[var(--cf-surface-2)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div>
            <label className="text-[12px] font-medium text-muted-foreground mb-1.5 block">
              Goal title
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Launch ChronosFlow MVP"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-[10px] border border-[var(--cf-border-default)] bg-background px-3 py-2 text-[13px] outline-none focus:border-[var(--cf-mint-border)]"
            />
          </div>

          {templates.length > 0 && (
            <div>
              <label className="text-[12px] font-medium text-muted-foreground mb-1.5 block">
                Link flexible template (optional)
              </label>
              <select
                value={form.templateId}
                onChange={(e) => {
                  const tpl = templates.find((t) => t.id === e.target.value);
                  setForm({
                    ...form,
                    templateId: e.target.value,
                    title: form.title || tpl?.title || "",
                  });
                }}
                className="w-full border border-[var(--cf-border-default)] bg-background px-3 py-2 text-[13px]"
              >
                <option value="">None (manual tracking)</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[12px] font-medium text-muted-foreground mb-1.5 block">
                Target
              </label>
              <input
                type="number"
                min="1"
                value={form.target}
                onChange={(e) => setForm({ ...form, target: Number(e.target.value) })}
                className="w-full rounded-[10px] border border-[var(--cf-border-default)] bg-background px-3 py-2 text-[13px] outline-none focus:border-[var(--cf-mint-border)]"
              />
            </div>
            <div>
              <label className="text-[12px] font-medium text-muted-foreground mb-1.5 block">
                Metric
              </label>
              <select
                value={form.metric}
                onChange={(e) => setForm({ ...form, metric: e.target.value })}
                className="w-full border border-[var(--cf-border-default)] bg-background px-3 py-2 text-[13px]"
              >
                <option value="completions">Sessions</option>
                <option value="hours">Hours</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[12px] font-medium text-muted-foreground mb-1.5 block">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full border border-[var(--cf-border-default)] bg-background px-3 py-2 text-[13px]"
              >
                <option value="">Personal</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[12px] font-medium text-muted-foreground mb-1.5 block">
                Due date
              </label>
              <input
                type="date"
                value={form.targetDate}
                onChange={(e) => setForm({ ...form, targetDate: e.target.value })}
                className="w-full rounded-[10px] border border-[var(--cf-border-default)] bg-background px-3 py-2 text-[13px] outline-none focus:border-[var(--cf-mint-border)]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-[10px] bg-[var(--cf-mint)] py-2.5 text-[13px] font-semibold text-[var(--cf-mint-ink)] hover:opacity-90 transition-opacity"
          >
            Save goal
          </button>
        </form>
      )}
    </div>
  );
}
