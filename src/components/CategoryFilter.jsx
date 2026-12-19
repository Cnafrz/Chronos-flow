import { CATEGORIES } from "@/lib/categories";

export default function CategoryFilter({ selected, onChange, categories = [] }) {
  const options = [
    { key: "all", label: "All" },
    ...CATEGORIES,
    ...categories.map((category) => ({
      key: category.id,
      label: category.name,
      color: category.color,
      emoji: category.icon,
    })),
  ];

  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((c) => {
        const active = selected === c.key;
        return (
          <button
            key={c.key}
            type="button"
            onClick={() => onChange(c.key)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-medium transition-colors duration-150 ${
              active
                ? "border-[var(--cf-mint)] bg-[var(--cf-mint)] text-[var(--cf-mint-ink)] font-semibold"
                : "border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] text-muted-foreground hover:text-foreground hover:border-[var(--cf-border-strong)]"
            }`}
          >
            {c.color ? (
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: active ? "var(--cf-mint-ink)" : c.color }}
              />
            ) : (
              "emoji" in c && c.emoji && <span className="text-[11px]">{c.emoji}</span>
            )}
            <span className={c.key === "all" ? "" : "hidden sm:inline"}>{c.label}</span>
          </button>
        );
      })}
    </div>
  );
}
