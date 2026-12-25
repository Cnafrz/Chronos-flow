import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { CATEGORIES } from "@/lib/categories";
import CategoryManager from "@/components/CategoryManager";

const CATEGORY_COLORS = {
  programming: "#8B5CF6",
  music: "#EC4899",
  business: "#06B6D4",
  creative: "#F59E0B",
  personal: "#10B981",
};

function resolveCategoryInfo(categoryValue, customCategories = []) {
  if (!categoryValue) return { key: "uncategorized", label: "General", color: "#71717a" };
  const lower = String(categoryValue).toLowerCase();
  const builtIn = CATEGORIES.find((c) => c.key === lower || c.label.toLowerCase() === lower);
  if (builtIn) return { key: builtIn.key, label: builtIn.label, color: CATEGORY_COLORS[builtIn.key] || "#8B5CF6" };
  const custom = customCategories.find(
    (c) => c.id === categoryValue || String(c.name || "").toLowerCase() === lower
  );
  if (custom) return { key: custom.id, label: custom.name, color: custom.color || "#8B5CF6" };
  return { key: lower, label: String(categoryValue), color: "#8B5CF6" };
}

export default function TemplatePicker({ templates, todayItems, categories = [], onToggle }) {
  const [open, setOpen] = useState(false);
  const [catFilter, setCatFilter] = useState("all");
  const inToday = (templateId) => todayItems.find((it) => it.templateId === templateId);

  const filterTabs = useMemo(() => {
    const seen = new Set();
    const tabs = [{ key: "all", label: "All", color: null }];
    for (const tpl of templates || []) {
      const info = resolveCategoryInfo(tpl.category, categories);
      if (!seen.has(info.key)) {
        seen.add(info.key);
        tabs.push(info);
      }
    }
    return tabs;
  }, [templates, categories]);

  const visibleTemplates = useMemo(() => {
    if (catFilter === "all") return templates;
    return templates.filter((tpl) => resolveCategoryInfo(tpl.category, categories).key === catFilter);
  }, [templates, categories, catFilter]);

  const remaining = visibleTemplates.filter((t) => !inToday(t.id)).length;

  return (
    <section aria-label="Flexible tasks" className="cf-glass rounded-[16px] px-4 py-1">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full h-9 flex items-center justify-between gap-2 bg-transparent text-[13px] font-medium text-foreground"
      >
        <span>Flexible tasks</span>
        <span className="text-[12px] text-muted-foreground tabular-nums">
          {open ? "▴" : "▾"}
        </span>
      </button>

      {open && (
        <div className="pb-3.5 pt-1 space-y-2.5">
          {filterTabs.length > 2 && (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {filterTabs.map((tab) => {
                const active = catFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setCatFilter(tab.key)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors shrink-0 ${
                      active
                        ? "bg-[#8B5CF6]/20 text-[#6d28d9] dark:text-[#ede9fe] border border-[#8B5CF6]/40"
                        : "bg-black/[0.03] dark:bg-white/[0.04] text-muted-foreground hover:text-foreground border border-transparent"
                    }`}
                  >
                    {tab.color && (
                      <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: tab.color }} />
                    )}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {visibleTemplates.length === 0 ? (
            <p className="text-[12.5px] text-muted-foreground py-2">
              {templates.length === 0
                ? "No flexible templates yet. Create reusable tasks from the Weekly page"
                : "No templates in this category"}
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {visibleTemplates.map((tpl) => {
                const entry = inToday(tpl.id);
                const isChecked = !!entry;
                const isCompleted = entry?.completed;
                const info = resolveCategoryInfo(tpl.category, categories);
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    dir="auto"
                    disabled={isCompleted}
                    title={`Category: ${info.label}`}
                    onClick={() => onToggle(tpl.id)}
                    className={`cf-pill h-8 px-3 inline-flex items-center gap-1.5 text-[12px] disabled:opacity-50 ${
                      isChecked
                        ? "border-[#8B5CF6] bg-[#8B5CF626] text-[#6d28d9] dark:text-[#c4b5fd]"
                        : ""
                    }`}
                  >
                    {isChecked ? (
                      <Check className="w-3 h-3 shrink-0" />
                    ) : (
                      <span
                        className="h-1.5 w-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: info.color }}
                      />
                    )}
                    <span>{tpl.title}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <CategoryManager />
            {visibleTemplates.length > 0 && remaining > 0 && (
              <button
                type="button"
                onClick={() => {
                  visibleTemplates
                    .filter((t) => !inToday(t.id))
                    .forEach((t) => onToggle(t.id));
                }}
                className="text-[11.5px] font-medium text-[#6d28d9] dark:text-[#c4b5fd] hover:underline"
              >
                Add all ({remaining})
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
