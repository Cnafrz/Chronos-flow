import { CATEGORIES } from "@/lib/categories";

export default function CategoryFilter({ selected, onChange, categories = [] }) {
  const options = [
    { key: "all", label: "All" },
    ...CATEGORIES.map((c) => ({
      key: c.key,
      label: c.label,
    })),
    ...categories.map((category) => ({
      key: category.id,
      label: category.name,
    })),
  ];

  return (
    <div
      className="no-scrollbar flex items-center gap-4 border-b border-[var(--cf-border-subtle)] overflow-x-auto"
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
            className={`relative whitespace-nowrap pb-2.5 text-[12px] font-medium transition-colors duration-150 shrink-0 ${
              active
                ? "text-foreground after:absolute after:inset-x-0 after:-bottom-[1px] after:h-[1.5px] after:bg-[var(--cf-mint)]"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {c.label}
          </button>
        );
      })}
    </div>
  );
}
