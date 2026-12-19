import { Check, GripVertical, Target } from "lucide-react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { useAppStore } from "@/store/useAppStore";
import CategoryBadge from "@/components/CategoryBadge";
import { formatDuration } from "@/lib/categories";

export default function TodayFocus({ items, onToggle }) {
  const reorderToday = useAppStore((s) => s.reorderToday);

  const onDragEnd = (result) => {
    if (!result.destination) return;
    const next = [...items];
    const [moved] = next.splice(result.source.index, 1);
    next.splice(result.destination.index, 0, moved);
    reorderToday(next);
  };

  return (
    <section
      aria-label="Today's Focus"
      className="rounded-[16px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-4"
    >
      <div className="flex items-center justify-between mb-3">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.06em] text-[var(--cf-mint)]">
          <Target className="w-3.5 h-3.5" />
          TODAY&apos;S FOCUS
        </span>
        <span dir="ltr" className="text-[11px] text-muted-foreground tabular-nums">
          {items.length} / 3
        </span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-[12px] border border-dashed border-[var(--cf-border-default)] px-4 py-5 text-center">
          <p className="text-[13px] text-muted-foreground">
            Pin up to 3 priority tasks from your checklist.
          </p>
        </div>
      ) : (
        <DragDropContext onDragEnd={onDragEnd}>
          <Droppable droppableId="focus" direction="horizontal">
            {(provided) => (
              <div
                ref={provided.innerRef}
                {...provided.droppableProps}
                className={`grid grid-cols-1 gap-3 ${items.length >= 2 ? "sm:grid-cols-2" : ""}`}
              >
                {items.map((item, index) => (
                  <Draggable key={item.id} draggableId={item.id} index={index}>
                    {(prov, snapshot) => (
                      <article
                        ref={prov.innerRef}
                        {...prov.draggableProps}
                        className={`rounded-[12px] border p-3.5 flex flex-col gap-2.5 transition-colors duration-150 ${
                          snapshot.isDragging
                            ? "border-[var(--cf-mint)] bg-[var(--cf-surface-2)]"
                            : "border-[var(--cf-border-default)] bg-[var(--cf-surface-2)]/60 hover:border-[var(--cf-mint-border)]"
                        }`}
                        style={{ ...prov.draggableProps.style }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              {...prov.dragHandleProps}
                              className="cursor-grab text-muted-foreground/40 hover:text-muted-foreground touch-none"
                            >
                              <GripVertical className="w-3.5 h-3.5" />
                            </span>
                            <span dir="ltr" className="text-[11px] font-semibold text-muted-foreground tabular-nums">
                              #{index + 1}
                            </span>
                            <CategoryBadge category={item.category} />
                          </div>
                          <button
                            type="button"
                            onClick={() => onToggle(item.id)}
                            aria-label={`Complete ${item.title}`}
                            className="w-[18px] h-[18px] rounded-full border border-[var(--cf-border-strong)] hover:border-[var(--cf-mint)] flex items-center justify-center transition-colors shrink-0"
                          >
                            <Check className="w-2.5 h-2.5 text-transparent" />
                          </button>
                        </div>

                        <p className="text-[15px] font-semibold leading-snug text-foreground line-clamp-2">
                          {item.title}
                        </p>

                        {(item.startTime || item.duration) && (
                          <div dir="ltr" className="text-[11px] text-muted-foreground tabular-nums flex items-center gap-1.5">
                            {item.startTime && <span>{item.startTime}{item.endTime ? `–${item.endTime}` : ""}</span>}
                            {item.startTime && item.duration && <span>·</span>}
                            {item.duration && <span>{formatDuration(item.duration)}</span>}
                          </div>
                        )}
                      </article>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </div>
            )}
          </Droppable>
        </DragDropContext>
      )}
    </section>
  );
}
