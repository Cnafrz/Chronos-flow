import { useState } from "react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { useTasks } from "@/hooks/useTasks";
import { useAppStore } from "@/store/useAppStore";
import ChecklistRow from "@/components/ChecklistRow";
import TemplatePicker from "@/components/TemplatePicker";
import TodayFocus from "@/components/TodayFocus";
import StreakBadge from "@/components/StreakBadge";
import CategoryFilter from "@/components/CategoryFilter";
import TodayTimeline from "@/components/TodayTimeline";
import UnifiedCommandBar from "@/components/UnifiedCommandBar";
import { reorder } from "@/lib/utils";
import { formatCalendarDate, getWeekdayLabel, calendarSystem } from "@/lib/calendar";

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const toLatinDigits = (str) =>
  String(str || "").replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));

export default function DailyView() {
  const t = useTasks();
  const { userProfile, tasks, calendarEvents } = useAppStore();
  const [filter, setFilter] = useState("all");
  const [commandPrefill, setCommandPrefill] = useState("");

  const calSys = calendarSystem(userProfile?.settings);
  const todayLabel = getWeekdayLabel(new Date(), calSys);
  const rawDateLabel = formatCalendarDate(new Date(), calSys);
  const dateLabel = document.documentElement.lang === "fa" ? rawDateLabel : toLatinDigits(rawDateLabel);
  const todayDow = WEEKDAYS[new Date().getDay()];
  const todayStr = new Date().toDateString();
  const todayIso = new Date().toISOString().slice(0, 10);

  const todayWeeklyBlocks = tasks.filter(
    (item) => item.type === "weekly_recurring" && item.day_of_week === todayDow
  );
  const todayEvents = calendarEvents.filter(
    (ev) => ev.date === todayStr || ev.date === todayIso
  );

  const { todayItems } = t;
  const completed = todayItems.filter((i) => i.completed).length;
  const total = todayItems.length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  const focusItems = [...todayItems]
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0))
    .filter((i) => !i.completed)
    .slice(0, 3);

  const filtered =
    filter === "all" ? todayItems : todayItems.filter((i) => i.category === filter);

  return (
    <div>
      {/* Stitch Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <p className="text-[12px] text-muted-foreground tabular-nums">{dateLabel}</p>
          <h1 className="text-[28px] font-semibold tracking-tight leading-tight capitalize text-foreground mt-0.5">
            {todayLabel}
          </h1>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] px-3 py-1 text-[12px] tabular-nums">
            <span className="text-muted-foreground">Progress</span>
            <div className="w-16 h-1.5 rounded-full bg-[var(--cf-surface-3)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--cf-mint)] transition-[width] duration-200"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span dir="ltr" className="text-foreground font-medium">
              {completed}/{total}
            </span>
          </div>
          <StreakBadge streak={t.streak} />
        </div>
      </header>

      {/* Main Stitch Grid — single DOM order, zero duplication */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        <div className="min-w-0 space-y-5 lg:col-start-1 lg:row-start-1">
          <UnifiedCommandBar
            prefill={commandPrefill}
            onPrefillConsumed={() => setCommandPrefill("")}
          />
          <TodayFocus items={focusItems} onToggle={t.toggleTask} />
        </div>

        {/* Right Timeline Rail (collapses under Focus below 1024px) */}
        <aside className="min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-3 lg:sticky lg:top-6">
          <TodayTimeline
            tasks={todayItems}
            weeklyBlocks={todayWeeklyBlocks}
            calendarEvents={todayEvents}
            onPickFreeSlot={(start, end) => setCommandPrefill(`at ${start}–${end} `)}
          />
        </aside>

        {/* Checklist */}
        <section
          aria-label="Today's Checklist"
          className="min-w-0 lg:col-start-1 lg:row-start-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-[13px] font-medium text-muted-foreground">
              Checklist
            </h2>
            <span dir="ltr" className="text-[11px] text-muted-foreground tabular-nums">
              {filtered.length} tasks
            </span>
          </div>

          <div className="mb-3">
            <CategoryFilter selected={filter} onChange={setFilter} categories={t.categories} />
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-[14px] border border-dashed border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] px-5 py-8 text-center">
              <p className="text-[13px] text-muted-foreground">
                {todayItems.length === 0
                  ? `No tasks yet. Press ${/Mac|iPhone|iPad|iPod/i.test(navigator.userAgent || "") && !/Android|Windows/i.test(navigator.userAgent || "") ? "⌘K" : "Ctrl K"} above to add your first task.`
                  : "No tasks in this category."}
              </p>
            </div>
          ) : (
            <DragDropContext
              onDragEnd={(res) => {
                if (!res.destination) return;
                const next = reorder(todayItems, res.source.index, res.destination.index);
                t.reorderToday(next);
              }}
            >
              <Droppable droppableId="today">
                {(provided) => (
                  <div ref={provided.innerRef} {...provided.droppableProps} className="space-y-2">
                    {filtered.map((item, index) => (
                      <Draggable key={item.id} draggableId={item.id} index={index}>
                        {(prov) => (
                          <ChecklistRow
                            ref={prov.innerRef}
                            draggableProps={prov.draggableProps}
                            dragHandleProps={prov.dragHandleProps}
                            item={item}
                            onToggle={t.toggleTask}
                            onPin={t.pinTask}
                            onToggleVisibility={t.toggleTaskVisibility}
                            onRemove={t.removeFlexibleFromToday}
                          />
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

        {/* Quiet Collapsible Flexible Tray */}
        <div className="min-w-0 lg:col-start-1 lg:row-start-3">
          <TemplatePicker
            templates={t.data.flexibleTemplates}
            todayItems={todayItems}
            onToggle={t.toggleTemplateInToday}
            onSelectAll={t.addAllTemplates}
          />
        </div>
      </div>
    </div>
  );
}
