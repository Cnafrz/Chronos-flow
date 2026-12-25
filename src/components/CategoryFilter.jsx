import { motion } from "framer-motion";
import { CATEGORIES } from "@/lib/categories";

export default function CategoryFilter({ selected, onChange, categories = [] }) {
  const seen = new Set();
  const options = [
    { key: "all", label: "All" },
    ...CATEGORIES.map((c) => ({ key: c.key, label: c.label })),
    ...categories.map((category) => ({ key: category.id, label: category.name })),
  ].filter((opt) => {
    const normalized = String(opt.label || "").trim().toLowerCase();
    if (!normalized || seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  });

  return (
    <div
      className="no-scrollbar flex items-center gap-[18px] text-[12px] overflow-x-auto"
      role="tablist"
      aria-label="Filter tasks by category"
    >
      {options.map((c) => {
        const active = selected === c.key;
        return (
          <button
            key={c.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(c.key)}
            className={`relative whitespace-nowrap pb-1.5 transition-colors duration-150 shrink-0 ${
              active
                ? "font-semibold text-[#6d28d9] dark:text-[#ede9fe]"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {c.label}
            {active && (
              <motion.span
                layoutId="cf-cat-active-underline"
                aria-hidden="true"
                transition={{ type: "spring", stiffness: 460, damping: 38, mass: 0.7 }}
                className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#8B5CF6] shadow-[0_0_8px_rgba(139,92,246,0.75)]"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
