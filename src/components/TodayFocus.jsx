import { Check, GripVertical } from "lucide-react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { useAppStore } from "@/store/useAppStore";
import { formatDuration } from "@/lib/categories";

const DOT_COLORS = {
  programming: "#5B84B1",
  music: "#8F7AA8",
  business: "#C28F3B",
  creative: "#B06D7E",
  personal: "#5B9A82",
};

export default function TodayFocus({ items, onToggle }) {
  const reorderToday = useAppStore((s) => s.reorderToday);
  const customCategories = useAppStore((s) => s.categories);

  const onDragEnd = (result) => {
    if (!result.destination) return;
    const next = [...items];
    const [moved] = next.splice(result.source.index, 1);
    next.splice(result.destination.index, 0, moved);
    reorderToday(next);
  };

  const getDotColor = (category) => {
    if (!category) return null;
    if (DOT_COLORS[category]) return DOT_COLORS[category];
    const custom = customCategories.find((c) => c.id === category);
    return custom?.color || null;
  };

  return (
    <section aria-label="Today's Focus">
      <div className="flex items-center justify-between mb-2.5">
        <h2 className="text-[12px] font-medium text-muted-foreground">Focus</h2>
        <span dir="ltr" className="font-mono text-[12px] text-muted-foreground tabular-nums">
          {items.length} / 3
        </span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-[12px] border border-dashed border-[var(--cf-border-default)] bg-transparent px-4 py-6 text-center">
          <p className="text-[13px] text-muted-foreground">
            Pin up to 3 priority tasks from your checklist
          </p>
        </div>
      ) : (
        <DragDropContext onDragEnd={onDragEnd}>
          <Droppable droppableId="focus" direction="horizontal">
            {(provided) => (
              <div
                ref={provided.innerRef}
                {...provided.droppableProps}
                className={`grid grid-cols-1 gap-3 ${
                  items.length === 1
                    ? ""
                    : items.length === 2
                    ? "sm:grid-cols-2"
                    : "sm:grid-cols-2 xl:grid-cols-3"
                }`}
              >
                {items.map((item, index) => {
                  const dotColor = getDotColor(item.category);
                  return (
                    <Draggable key={item.id} draggableId={item.id} index={index}>
                      {(prov, snapshot) => (
                        <article
                          ref={prov.innerRef}
                          {...prov.draggableProps}
                          className={`group rounded-[12px] border bg-[var(--cf-surface-1)] p-4 min-h-[116px] flex flex-col justify-between gap-3 transition-colors duration-150 ${
                            snapshot.isDragging
                              ? "border-[var(--cf-mint)] bg-[var(--cf-surface-2)]"
                              : index === 0
                              ? "border-[var(--cf-mint-border)] hover:border-[var(--cf-mint)]"
                              : "border-[var(--cf-border-subtle)] hover:border-[var(--cf-border-strong)]"
                          }`}
                          style={{ ...prov.draggableProps.style }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                {...prov.dragHandleProps}
                                className="cursor-grab text-muted-foreground/30 hover:text-muted-foreground sm:opacity-0 sm:group-hover:opacity-100 transition-opacity touch-none -ms-1"
                              >
                                <GripVertical className="w-3.5 h-3.5" />
                              </span>
                              <span
                                dir="ltr"
                                className={`font-mono text-[12px] tabular-nums ${
                                  index === 0 ? "text-[var(--cf-mint)]" : "text-muted-foreground"
                                }`}
                              >
                                0{index + 1}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onToggle(item.id)}
                              aria-label={`Complete ${item.title}`}
                              className="w-[18px] h-[18px] rounded-full border-[1.5px] border-[var(--cf-border-strong)] hover:border-[var(--cf-mint)] flex items-center justify-center transition-colors shrink-0"
                            >
                              <Check className="w-2.5 h-2.5 text-transparent" />
                            </button>
                          </div>

                          <p className="text-[14px] font-medium leading-[1.35] text-foreground line-clamp-2">
                            {item.title}
                          </p>

                          <div className="flex items-center justify-between gap-2 min-h-[16px]">
                            <div dir="ltr" className="font-mono text-[11px] text-muted-foreground tabular-nums truncate">
                              {item.startTime
                                ? `${item.startTime}${item.endTime ? `–${item.endTime}` : ""}`
                                : item.duration
                                ? formatDuration(item.duration)
                                : "Anytime"}
                            </div>
                            {dotColor && (
                              <span
                                className="h-2 w-2 rounded-full shrink-0"
                                style={{ backgroundColor: dotColor }}
                                title={item.category}
                                aria-hidden="true"
                              />
                            )}
                          </div>
                        </article>
                      )}
                    </Draggable>
                  );
                })}
                {provided.placeholder}
              </div>
            )}
          </Droppable>
        </DragDropContext>
      )}
    </section>
  );
}
