import { getCategory } from "@/lib/categories";
import { useAppStore } from "@/store/useAppStore";

const DOT_COLORS = {
  programming: "#5B84B1",
  music: "#8F7AA8",
  business: "#C28F3B",
  creative: "#B06D7E",
  personal: "#5B9A82",
};

export default function CategoryBadge({ category }) {
  const customCategory = useAppStore((state) => state.categories.find((item) => item.id === category));
  const builtIn = getCategory(category);

  if (builtIn) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--cf-border-subtle)] bg-[var(--cf-surface-2)] px-2 py-0.5 text-[11px] font-medium text-muted-foreground shrink-0">
        <span
          className="h-1.5 w-1.5 rounded-full shrink-0"
          style={{ backgroundColor: DOT_COLORS[builtIn.key] || "currentColor" }}
          aria-hidden="true"
        />
        <span className="hidden sm:inline">{builtIn.label}</span>
      </span>
    );
  }

  if (customCategory) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--cf-border-subtle)] bg-[var(--cf-surface-2)] px-2 py-0.5 text-[11px] font-medium text-muted-foreground shrink-0">
        <span
          className="h-1.5 w-1.5 rounded-full shrink-0"
          style={{ backgroundColor: customCategory.color || "currentColor" }}
          aria-hidden="true"
        />
        <span className="hidden sm:inline">{customCategory.name}</span>
      </span>
    );
  }

  return null;
}
