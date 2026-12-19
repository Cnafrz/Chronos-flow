import { forwardRef, memo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, Clock, X, GripVertical, Timer, Target } from "lucide-react";
import CategoryBadge from "@/components/CategoryBadge";
import { formatDuration } from "@/lib/categories";

const ChecklistRow = memo(forwardRef(function ChecklistRow(
  { item, draggableProps, dragHandleProps, onToggle, onPin, onRemove },
  ref
) {
  return (
    <motion.div
      ref={ref}
      layout
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      {...draggableProps}
      className={`group flex items-center gap-3 rounded-[12px] border px-3.5 py-3 transition-colors duration-150 ${
        item.pinned
          ? "border-[var(--cf-mint-border)] bg-[var(--cf-surface-2)]"
          : "border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] hover:border-[var(--cf-border-strong)]"
      } ${item.completed ? "opacity-55" : ""}`}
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
        className={`relative shrink-0 w-[18px] h-[18px] rounded-full border-[1.5px] flex items-center justify-center transition-all duration-180 cursor-pointer ${
          item.completed
            ? "bg-[var(--cf-mint)] border-[var(--cf-mint)] scale-105"
            : "border-[var(--cf-border-strong)] hover:border-[var(--cf-mint)]"
        }`}
      >
        <AnimatePresence>
          {item.completed && (
            <motion.div
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 24 }}
            >
              <Check className="w-2.5 h-2.5 text-[var(--cf-mint-ink)]" strokeWidth={3} />
            </motion.div>
          )}
        </AnimatePresence>
      </button>

      <div className="flex-1 min-w-0 flex items-center gap-2">
        <span
          className={`text-[14px] font-medium truncate ${
            item.completed ? "line-through text-muted-foreground" : "text-foreground"
          }`}
        >
          {item.title}
        </span>
        <CategoryBadge category={item.category} />
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {item.startTime && (
          <span dir="ltr" className="hidden sm:inline-flex items-center gap-1 text-[12px] text-muted-foreground tabular-nums">
            <Clock className="w-3 h-3" />
            {fmt(item.startTime)}{item.endTime ? `–${fmt(item.endTime)}` : ""}
          </span>
        )}
        {item.duration && (
          <span dir="ltr" className="inline-flex items-center gap-1 text-[12px] text-muted-foreground tabular-nums">
            <Timer className="w-3 h-3" />
            {formatDuration(item.duration)}
          </span>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPin(item.id);
          }}
          className={`p-1.5 rounded-[8px] transition-colors duration-150 touch-manipulation cursor-pointer ${
            item.pinned
              ? "text-[var(--cf-mint)] bg-[var(--cf-mint-soft)] ring-1 ring-[var(--cf-mint-border)]"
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

function fmt(t) {
  if (!t) return "";
  const [h, m] = t.split(":");
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export default ChecklistRow;
