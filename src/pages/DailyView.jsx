import { useMemo, useState } from "react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { useTasks } from "@/hooks/useTasks";
import { useAppStore } from "@/store/useAppStore";
import ChecklistRow from "@/components/ChecklistRow";
import TemplatePicker from "@/components/TemplatePicker";
import TodayFocus from "@/components/TodayFocus";
import CategoryFilter from "@/components/CategoryFilter";
import TodayTimeline from "@/components/TodayTimeline";
import UnifiedCommandBar from "@/components/UnifiedCommandBar";
import { reorder } from "@/lib/utils";
import { formatCalendarDate, getWeekdayLabel, calendarSystem, dateRangeIncludes } from "@/lib/calendar";
import { buildDayTimeline, parseTimeToMinutes } from "@/lib/timeline";
import { formatShortcut } from "@/lib/platform";

function formatClock(minutes) {
  if (minutes >= 24 * 60) return "00:00";
  const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

function computeGaps(timeline, rangeStart, rangeEnd) {
  if (rangeEnd <= rangeStart) return { slots: [], total: 0 };
  const busy = timeline
    .filter((item) => item.endMin > rangeStart && item.startMin < rangeEnd)
    .map((item) => [Math.max(rangeStart, item.startMin), Math.min(rangeEnd, item.endMin)])
    .sort((a, b) => a[0] - b[0]);

  const merged = [];
  for (const [s, e] of busy) {
    if (!merged.length || s > merged[merged.length - 1][1]) merged.push([s, e]);
    else merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], e);
  }

  const slots = [];
  let total = 0;
  let cursor = rangeStart;
  for (const [s, e] of merged) {
    if (s - cursor >= 15) {
      slots.push({ start: formatClock(cursor), end: formatClock(s), startMin: cursor, endMin: s, minutes: s - cursor });
      total += s - cursor;
    }
    cursor = Math.max(cursor, e);
  }
  if (rangeEnd - cursor >= 15) {
    slots.push({ start: formatClock(cursor), end: formatClock(rangeEnd), startMin: cursor, endMin: rangeEnd, minutes: rangeEnd - cursor });
    total += rangeEnd - cursor;
  }
  return { slots, total };
}

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const toLatinDigits = (str) =>
  String(str || "").replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));

function formatDurationShort(mins) {
  if (!mins || mins <= 0) return "0m";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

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

  const todayWeeklyBlocks = tasks.filter(
    (item) => item.type === "weekly_recurring" && item.day_of_week === todayDow
  );
  const todayEvents = calendarEvents.filter((ev) => dateRangeIncludes(ev));

  const { todayItems } = t;
  const completed = todayItems.filter((i) => i.completed).length;
  const total = todayItems.length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  const timeline = useMemo(
    () =>
      buildDayTimeline({
        tasks: todayItems,
        weeklyBlocks: todayWeeklyBlocks,
        calendarEvents: todayEvents,
      }),
    [todayItems, todayWeeklyBlocks, todayEvents]
  );

  const { unscheduledPlannedMinutes, unscheduledRemainingMinutes } = useMemo(() => {
    let planned = 0;
    let remaining = 0;
    for (const item of todayItems) {
      if (item.type === "calendar_event") continue;
      if (parseTimeToMinutes(item.startTime) !== null) continue;
      const dur = Number(item.duration) || 0;
      if (dur <= 0) continue;
      planned += dur;
      if (!item.completed) remaining += dur;
    }
    return { unscheduledPlannedMinutes: planned, unscheduledRemainingMinutes: remaining };
  }, [todayItems]);

  const totalPlannedMinutes = useMemo(
    () =>
      timeline.reduce((sum, item) => sum + Math.max(0, item.endMin - item.startMin), 0) +
      unscheduledPlannedMinutes,
    [timeline, unscheduledPlannedMinutes]
  );

  const { dayStartMin, dayEndMin, dayEndLabel, freeSlots, freeMinutes, totalFreeMinutes } = useMemo(() => {
    const rawStart = parseTimeToMinutes(userProfile?.settings?.dayStart || "08:00");
    const rawEnd = parseTimeToMinutes(userProfile?.settings?.dayEnd || "00:00");
    const startMin = rawStart ?? 8 * 60;
    // "00:00" or any bedtime <= wake time means midnight (24:00 = 1440m)
    const endMin = rawEnd === null || rawEnd === 0 || rawEnd <= startMin ? 24 * 60 : rawEnd;

    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const roundedNow = Math.ceil(nowMin / 15) * 15;
    const remainingStart = Math.max(startMin, Math.min(endMin, roundedNow));

    const totalResult = computeGaps(timeline, startMin, endMin);
    const remainingResult = computeGaps(timeline, remainingStart, endMin);

    return {
      dayStartMin: startMin,
      dayEndMin: endMin,
      dayEndLabel: formatClock(endMin),
      freeSlots: remainingResult.slots,
      freeMinutes: Math.max(0, remainingResult.total - unscheduledRemainingMinutes),
      totalFreeMinutes: Math.max(0, totalResult.total - unscheduledPlannedMinutes),
    };
  }, [
    timeline,
    userProfile?.settings?.dayStart,
    userProfile?.settings?.dayEnd,
    unscheduledRemainingMinutes,
    unscheduledPlannedMinutes,
  ]);

  // Flexible-only suggestions fitted strictly into upcoming free slots (never weekly_recurring)
  const smartSuggestions = useMemo(() => {
    const addedTemplateIds = new Set(
      todayItems.filter((it) => it.templateId).map((it) => it.templateId)
    );
    const templates = (t.data.flexibleTemplates || []).filter(
      (tpl) => !addedTemplateIds.has(tpl.id)
    );

    const results = [];
    for (const tpl of templates) {
      const duration = Number(tpl.duration) > 0 ? Number(tpl.duration) : 30;
      const matchingSlot = freeSlots.find((slot) => slot.minutes >= duration);
      if (!matchingSlot) continue;
      const recEndMin = Math.min(matchingSlot.endMin, matchingSlot.startMin + duration);
      results.push({
        id: tpl.id,
        templateId: tpl.id,
        title: tpl.title,
        duration,
        category: tpl.category || null,
        recommended_slot: `${formatClock(matchingSlot.startMin)}–${formatClock(recEndMin)}`,
        slotStartMin: matchingSlot.startMin,
        slotGapMinutes: matchingSlot.minutes,
      });
    }

    // Prioritize templates that fit nicely in the nearest upcoming gap
    results.sort(
      (a, b) => a.slotStartMin - b.slotStartMin || a.slotGapMinutes - b.slotGapMinutes || a.duration - b.duration
    );
    return results;
  }, [t.data.flexibleTemplates, todayItems, freeSlots]);

  const plannedLabel = formatDurationShort(totalPlannedMinutes);

  const focusItems = [...todayItems]
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0))
    .filter((i) => !i.completed)
    .slice(0, 3);

  const filtered =
    filter === "all" ? todayItems : todayItems.filter((i) => i.category === filter);

  return (
    <div>
      {/* Editorial Day Header */}
      <header className="mb-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[var(--cf-border-subtle)]">
          <div className="min-w-0">
            <p className="font-mono text-[12px] text-muted-foreground tabular-nums">{dateLabel}</p>
            <h1 className="font-heading text-[36px] font-medium tracking-[-0.03em] leading-[1.08] capitalize text-foreground mt-1.5">
              {todayLabel}
            </h1>
          </div>

          <div className="flex items-center gap-6 pb-0.5">
            <div className="text-end">
              <div dir="ltr" className="font-mono text-[16px] font-medium text-foreground tabular-nums">
                {completed}/{total}
              </div>
              <div className="text-[11px] text-muted-foreground">Completed</div>
            </div>
            <div className="text-end">
              <div dir="ltr" className="font-mono text-[16px] font-medium text-[var(--cf-amber)] tabular-nums">
                {t.streak}d
              </div>
              <div className="text-[11px] text-muted-foreground">Streak</div>
            </div>
            <div className="text-end">
              <div dir="ltr" className="font-mono text-[16px] font-medium text-foreground tabular-nums">
                {plannedLabel}
              </div>
              <div className="text-[11px] text-muted-foreground">Planned</div>
            </div>
          </div>
        </div>
        <div className="-mt-[1px] h-[2px] w-full bg-[var(--cf-surface-3)] overflow-hidden rounded-[2px]">
          <div
            className="h-full bg-[var(--cf-mint)] transition-[width] duration-200 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
      </header>

      {/* Main Grid — single DOM order, zero duplication */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-10 items-start">
        <div className="min-w-0 space-y-7 lg:col-start-1 lg:row-start-1">
          <UnifiedCommandBar
            prefill={commandPrefill}
            onPrefillConsumed={() => setCommandPrefill("")}
            freeSlots={freeSlots}
            freeMinutes={freeMinutes}
            totalFreeMinutes={totalFreeMinutes}
            dayEndLabel={dayEndLabel}
            smartSuggestions={smartSuggestions}
          />
          <TodayFocus items={focusItems} onToggle={t.toggleTask} />
        </div>

        {/* Right Editorial Time Axis (collapses below Checklist under 1024px) */}
        <aside className="min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-3 lg:sticky lg:top-6">
          <TodayTimeline
            tasks={todayItems}
            weeklyBlocks={todayWeeklyBlocks}
            calendarEvents={todayEvents}
            dayStartMin={dayStartMin}
            dayEndMin={dayEndMin}
            dayEndLabel={dayEndLabel}
            onPickFreeSlot={(start, end) => setCommandPrefill(`at ${start}–${end} `)}
          />
        </aside>

        {/* De-boxed Checklist */}
        <section
          aria-label="Today's Checklist"
          className="min-w-0 lg:col-start-1 lg:row-start-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h2 className="text-[12px] font-medium text-muted-foreground">
              Checklist
            </h2>
            <span dir="ltr" className="font-mono text-[11px] text-muted-foreground tabular-nums">
              {filtered.length} tasks
            </span>
          </div>

          <div className="mb-2">
            <CategoryFilter selected={filter} onChange={setFilter} categories={t.categories} />
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-[10px] border border-dashed border-[var(--cf-border-default)] bg-transparent px-6 py-8 text-center mt-2">
              <p className="text-[13px] text-muted-foreground">
                {todayItems.length === 0
                  ? formatShortcut("K")
                    ? `No tasks scheduled yet. Press ${formatShortcut("K")} to add your first task`
                    : "No tasks scheduled yet. Add your first task above"
                  : "No tasks in this category"}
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
                  <div ref={provided.innerRef} {...provided.droppableProps}>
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
