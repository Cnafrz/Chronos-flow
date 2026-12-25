import { forwardRef, memo } from "react";
import { GripVertical, Lock, Users, X } from "lucide-react";

function formatEndTime(startTime, endTime, duration) {
  if (endTime) return fmt(endTime);
  if (!startTime || !duration) return null;
  const [h, m] = startTime.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  const total = Math.min(23 * 60 + 59, h * 60 + m + Number(duration));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function fmt(t) {
  if (!t) return "";
  const [h, m] = t.split(":");
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

const ChecklistRow = memo(
  forwardRef(function ChecklistRow(
    { item, draggableProps, dragHandleProps, onToggle, onPin, onToggleVisibility, onRemove },
    ref
  ) {
    const computedEnd = formatEndTime(item.startTime, item.endTime, item.duration);
    const timeRange = item.startTime
      ? computedEnd
        ? `${fmt(item.startTime)}–${computedEnd}`
        : fmt(item.startTime)
      : item.duration
      ? `${item.duration}m`
      : null;

    return (
      <div
        ref={ref}
        {...draggableProps}
        className={`group flex items-center gap-3 min-h-[40px] px-2 border-t border-[var(--cf-border-subtle)] transition-colors duration-150 ${
          item.completed
            ? "opacity-50"
            : item.pinned
            ? "bg-[#8B5CF61f] rounded-[10px] border-t-transparent my-0.5"
            : "hover:bg-black/[0.03] dark:hover:bg-white/[0.03]"
        }`}
      >
        <input
          type="checkbox"
          checked={Boolean(item.completed)}
          data-checked={item.completed ? "true" : "false"}
          onChange={() => onToggle(item.id)}
          aria-label={item.title}
          className="cf-checkbox"
        />

        <span
          dir="auto"
          className={`flex-1 min-w-0 truncate text-[13px] ${
            item.completed ? "line-through text-muted-foreground" : "text-foreground"
          }`}
        >
          {item.title}
        </span>

        {timeRange && (
          <span
            dir="ltr"
            className="hidden sm:inline-flex ms-auto text-[12px] text-muted-foreground tabular-nums shrink-0"
          >
            {timeRange}
          </span>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          {!item.completed && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPin(item.id);
              }}
              aria-label={item.pinned ? "Remove from Today's Focus" : "Add to Today's Focus"}
              className={`text-[12px] transition-opacity whitespace-nowrap ${
                item.pinned
                  ? "text-[#7c3aed] dark:text-[#c4b5fd] font-medium"
                  : "text-muted-foreground sm:opacity-0 sm:group-hover:opacity-100 hover:text-[#6d28d9] dark:hover:text-[#c4b5fd]"
              }`}
            >
              {item.pinned ? "★ Focus" : "☆ Focus"}
            </button>
          )}

          {onToggleVisibility && item.type !== "calendar_event" && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleVisibility(item.id);
              }}
              title={item.visibility === "shared" ? "Shared with partner" : "Private"}
              className={`p-1 rounded-[6px] transition-opacity cursor-pointer ${
                item.visibility === "shared"
                  ? "text-[#6d28d9] dark:text-[#c4b5fd]"
                  : "text-muted-foreground/50 hover:text-foreground sm:opacity-0 sm:group-hover:opacity-100"
              }`}
              aria-label={item.visibility === "shared" ? "Make task private" : "Share task with partner"}
            >
              {item.visibility === "shared" ? <Users className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            </button>
          )}

          {(item.source === "quick_capture" ||
            item.source === "flexible" ||
            item.source === "ai" ||
            (item.type === "instance" &&
              !item.weeklyTaskId &&
              !String(item.id).startsWith("calendar-"))) && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRemove(item.id);
              }}
              className="p-1 rounded-[6px] text-muted-foreground/45 hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
              aria-label="Remove task"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          <span
            {...dragHandleProps}
            className="cursor-grab text-muted-foreground/25 hover:text-muted-foreground sm:opacity-0 sm:group-hover:opacity-100 transition-opacity touch-none shrink-0"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    );
  })
);

export default ChecklistRow;
