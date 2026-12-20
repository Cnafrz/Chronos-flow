import { useState } from "react";
import { ChevronDown, Check } from "lucide-react";
import CategoryBadge from "@/components/CategoryBadge";
import CategoryManager from "@/components/CategoryManager";

export default function TemplatePicker({ templates, todayItems, onToggle }) {
  const [open, setOpen] = useState(false);
  const inToday = (templateId) => todayItems.find((it) => it.templateId === templateId);
  const remaining = templates.filter((t) => !inToday(t.id)).length;

  return (
    <section
      aria-label="Flexible task templates"
      className={`rounded-[10px] border overflow-hidden transition-colors duration-150 ${
        open
          ? "border-[var(--cf-border-default)] bg-[var(--cf-surface-1)]"
          : "border-dashed border-[var(--cf-border-default)] bg-transparent"
      }`}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 px-3.5 py-3 text-start hover:bg-[var(--cf-surface-1)]/60 transition-colors duration-150"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[13px] font-medium text-muted-foreground">
            Flexible task templates
          </span>
          <span className="text-[12px] text-muted-foreground/75 tabular-nums">
            {templates.length === 0 ? "None yet" : `${remaining} available`}
          </span>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="border-t border-[var(--cf-border-subtle)] px-4 py-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <CategoryManager />
            {templates.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  templates
                    .filter((t) => !inToday(t.id))
                    .forEach((t) => onToggle(t.id));
                }}
                disabled={remaining === 0}
                className="text-[12px] font-medium text-primary hover:opacity-80 transition-opacity disabled:opacity-35"
              >
                {remaining > 0 ? `Add all (${remaining})` : "All added"}
              </button>
            )}
          </div>

          {templates.length === 0 ? (
            <p className="text-[13px] text-muted-foreground py-3 text-center">
              No flexible templates yet. Create reusable tasks from the Weekly page.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {templates.map((tpl) => {
                const entry = inToday(tpl.id);
                const isChecked = !!entry;
                const isCompleted = entry?.completed;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    disabled={isCompleted}
                    onClick={() => onToggle(tpl.id)}
                    className={`inline-flex items-center gap-2 rounded-[8px] border px-3 py-1.5 text-[12px] font-medium transition-colors duration-150 disabled:opacity-50 ${
                      isChecked
                        ? "border-[var(--cf-mint-border)] bg-[var(--cf-mint-soft)] text-[var(--cf-mint)]"
                        : "border-[var(--cf-border-subtle)] bg-[var(--cf-surface-2)] text-foreground hover:border-[var(--cf-border-default)]"
                    }`}
                  >
                    {isChecked && <Check className="w-3 h-3" />}
                    <span>{tpl.title}</span>
                    <CategoryBadge category={tpl.category} />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
