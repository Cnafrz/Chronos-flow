import { forwardRef, memo } from "react";
import { motion } from "framer-motion";
import { Check, Clock, X, GripVertical, Timer, Target, Lock, Users } from "lucide-react";
import CategoryBadge from "@/components/CategoryBadge";
import { formatDuration } from "@/lib/categories";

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

const ChecklistRow = memo(forwardRef(function ChecklistRow(
  { item, draggableProps, dragHandleProps, onToggle, onPin, onToggleVisibility, onRemove },
  ref
) {
  const computedEnd = formatEndTime(item.startTime, item.endTime, item.duration);
  const timeRange = item.startTime
    ? computedEnd
      ? `${fmt(item.startTime)}–${computedEnd}`
      : fmt(item.startTime)
    : null;

  return (
    <motion.div
      ref={ref}
      layout
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      {...draggableProps}
      className={`group flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-1.5 rounded-[12px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] px-3.5 py-3 hover:border-[var(--cf-border-strong)] transition-colors duration-150 ${
        item.completed ? "opacity-55" : ""
      }`}
    >
      <span
        {...dragHandleProps}
        className="cursor-grab text-muted-foreground/35 hover:text-muted-foreground touch-none shrink-0"
      >
        <GripVertical className="w-4 h-4" />
      </span>

      <button
        type="button"
        onClick={() => onToggle(item.id)}
        aria-label={item.completed ? `Mark ${item.title} incomplete` : `Complete ${item.title}`}
        className={`relative shrink-0 w-[18px] h-[18px] rounded-full border-[1.5px] flex items-center justify-center transition-colors duration-150 ease-out cursor-pointer ${
          item.completed
            ? "bg-[var(--cf-mint)] border-[var(--cf-mint)]"
            : "border-[var(--cf-border-strong)] hover:border-[var(--cf-mint)]"
        }`}
      >
        <Check
          className={`w-2.5 h-2.5 text-[var(--cf-mint-ink)] transition-opacity ease-out ${
            item.completed ? "opacity-100" : "opacity-0"
          }`}
          style={{ transitionDuration: "140ms" }}
          strokeWidth={3}
        />
      </button>

      <div className="flex-1 min-w-[140px] flex flex-col gap-0.5">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`text-[14px] font-medium truncate ${
              item.completed ? "line-through text-muted-foreground" : "text-foreground"
            }`}
          >
            {item.title}
          </span>
          {item.category ? (
            <CategoryBadge category={item.category} />
          ) : (
            <span className="hidden sm:inline-flex items-center rounded-full border border-[var(--cf-border-subtle)] bg-[var(--cf-surface-2)] px-2 py-0.5 text-[11px] text-muted-foreground shrink-0">
              General
            </span>
          )}
        </div>
        {(timeRange || item.duration) && (
          <div dir="ltr" className="flex items-center gap-2.5 font-mono text-[11px] text-muted-foreground tabular-nums sm:hidden">
            {timeRange && (
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3 shrink-0" />
                {timeRange}
              </span>
            )}
            {item.duration && (
              <span className="inline-flex items-center gap-1">
                <Timer className="w-3 h-3 shrink-0" />
                {formatDuration(item.duration)}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2.5 shrink-0 ms-auto sm:ms-0">
        {timeRange && (
          <span
            dir="ltr"
            className="hidden sm:inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground tabular-nums"
          >
            <Clock className="w-3 h-3 shrink-0" />
            {timeRange}
          </span>
        )}
        {item.duration && (
          <span
            dir="ltr"
            className="hidden sm:inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground tabular-nums"
          >
            <Timer className="w-3 h-3 shrink-0" />
            {formatDuration(item.duration)}
          </span>
        )}
        {onToggleVisibility && item.type !== "calendar_event" && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleVisibility(item.id);
            }}
            title={item.visibility === "shared" ? "Shared with partner (click to make private)" : "Private (click to share with partner)"}
            className={`p-1.5 rounded-[8px] transition-colors duration-150 touch-manipulation cursor-pointer ${
              item.visibility === "shared"
                ? "text-[var(--cf-mint)] bg-[var(--cf-mint-soft)]"
                : "text-muted-foreground/45 hover:text-foreground hover:bg-[var(--cf-surface-3)] opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
            }`}
            aria-label={item.visibility === "shared" ? "Make task private" : "Share task with partner"}
          >
            {item.visibility === "shared" ? (
              <Users className="w-3.5 h-3.5" />
            ) : (
              <Lock className="w-3.5 h-3.5" />
            )}
          </button>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPin(item.id);
          }}
          className={`p-1.5 rounded-[8px] transition-colors duration-150 touch-manipulation cursor-pointer ${
            item.pinned
              ? "text-[var(--cf-mint)] bg-[var(--cf-mint-soft)]"
              : "text-muted-foreground/45 hover:text-foreground hover:bg-[var(--cf-surface-3)] opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
          }`}
          aria-label={item.pinned ? "Remove from Today's Focus" : "Add to Today's Focus"}
        >
          <Target className="w-3.5 h-3.5" />
        </button>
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
            className="p-1.5 rounded-[8px] text-muted-foreground/45 hover:text-destructive hover:bg-destructive/10 transition-colors duration-150 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 touch-manipulation cursor-pointer"
            aria-label="Remove task"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </motion.div>
  );
}));

export default ChecklistRow;
