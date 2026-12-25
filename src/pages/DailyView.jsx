import { useMemo, useState } from "react";
import { motion } from "framer-motion";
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
  const { userProfile, tasks, calendarEvents, updateTask, addTaskToToday } = useAppStore();
  const [filter, setFilter] = useState("all");
  const [commandPrefill, setCommandPrefill] = useState("");
  const [mobileTab, setMobileTab] = useState("checklist");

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

  const focusItems = [...todayItems]
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0))
    .filter((i) => !i.completed)
    .slice(0, 3);

  const filtered =
    filter === "all" ? todayItems : todayItems.filter((i) => i.category === filter);

  const handleExtendFocus = (item, extraMinutes = 10) => {
    if (!item || item.type === "calendar_event") return;
    const nextDuration = (Number(item.duration) || 30) + extraMinutes;
    const updates = { duration: nextDuration };
    if (item.startTime) {
      const baseEnd = parseTimeToMinutes(item.endTime) ?? (parseTimeToMinutes(item.startTime) + (Number(item.duration) || 30));
      if (baseEnd !== null) {
        updates.endTime = formatClock(Math.min(23 * 60 + 59, baseEnd + extraMinutes));
      }
    }
    updateTask(item.id, updates);
  };

  return (
    <div className="space-y-3.5">
      {/* Compact Header fitting cleanly above the fold at 100% zoom */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1
            dir="auto"
            className="font-heading text-[24px] sm:text-[26px] font-semibold tracking-[-0.025em] leading-[1.08] capitalize text-foreground text-start"
          >
            {todayLabel}
          </h1>
          <p dir="auto" className="text-[11.5px] text-muted-foreground tabular-nums mt-0.5 text-start">
            {dateLabel}
          </p>
        </div>

        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-5 text-[11.5px] text-muted-foreground tabular-nums">
            <span dir="ltr">
              <b className="text-[15px] font-semibold text-foreground me-1">{completed}/{total}</b>done
            </span>
            <span dir="ltr">
              <b className="text-[15px] font-semibold text-[#7c3aed] dark:text-[#c4b5fd] me-1">{t.streak}d</b>streak
            </span>
            <span dir="ltr">
              <b className="text-[15px] font-semibold text-foreground me-1">{formatDurationShort(freeMinutes)}</b>free
            </span>
          </div>
          {total > 0 && (
            <div
              role="progressbar"
              aria-valuenow={Math.round((completed / total) * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Daily task completion progress"
              className="w-full min-w-[160px] h-[4px] rounded-full bg-black/[0.08] dark:bg-white/[0.10] overflow-hidden"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#c084fc] transition-[width] duration-300 ease-out"
                style={{ width: `${Math.round((completed / total) * 100)}%` }}
              />
            </div>
          )}
        </div>
      </header>

      {/* Full-Width Glass Command Bar (desktop; mobile uses thumb-zone + bottom sheet) */}
      <div className="hidden lg:block">
        <UnifiedCommandBar
          prefill={commandPrefill}
          onPrefillConsumed={() => setCommandPrefill("")}
          freeSlots={freeSlots}
          freeMinutes={freeMinutes}
          totalFreeMinutes={totalFreeMinutes}
          dayEndLabel={dayEndLabel}
          smartSuggestions={smartSuggestions}
        />
      </div>

      {/* Mobile Segmented Control: Checklist / Timeline */}
      <div
        role="tablist"
        aria-label="Home view switcher"
        className="cf-glass grid grid-cols-2 rounded-full p-1 lg:hidden"
      >
        {[
          { key: "checklist", label: "Checklist" },
          { key: "timeline", label: "Timeline" },
        ].map((tab) => {
          const active = mobileTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMobileTab(tab.key)}
              className={`relative h-9 rounded-full text-[13px] font-medium transition-colors ${
                active ? "text-[#6d28d9] dark:text-white font-semibold" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="cf-mobile-home-seg"
                  aria-hidden="true"
                  transition={{ type: "spring", stiffness: 300, damping: 28, mass: 0.85 }}
                  className="cf-seg-pill pointer-events-none absolute inset-0 rounded-full"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Refined Two-Column Geometry fitting cleanly at 100% desktop zoom */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-5 xl:gap-6 items-start">
        <motion.div
          key={`col-checklist-${mobileTab}`}
          initial={{ opacity: 0.65, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ type: "spring", stiffness: 320, damping: 30, mass: 0.75 }}
          className={`min-w-0 space-y-3 ${mobileTab === "checklist" ? "block" : "hidden lg:block"}`}
        >
          {/* Focus Hero + Dashed 02/03 Slots */}
          <TodayFocus
            items={focusItems}
            onToggle={t.toggleTask}
            onExtend={handleExtendFocus}
          />

          {/* Glass Checklist Card — backdrop-filter sits on sibling layer so DnD fixed coords never offset */}
          <section
            aria-label="Today's Checklist"
            className="relative rounded-[16px] px-4 py-3"
          >
            <div aria-hidden="true" className="cf-glass pointer-events-none absolute inset-0 rounded-[16px]" />
            <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[13px] font-semibold text-foreground">Checklist</h2>
              <span dir="ltr" className="text-[11px] text-muted-foreground tabular-nums">
                {filtered.length} tasks
              </span>
            </div>

            <div className="py-2">
              <CategoryFilter selected={filter} onChange={setFilter} categories={t.categories} />
            </div>

            {filtered.length === 0 ? (
              <div className="py-8 text-center">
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
                  if (!res.destination || res.source.index === res.destination.index) return;
                  if (filter === "all") {
                    const next = reorder(todayItems, res.source.index, res.destination.index);
                    t.reorderToday(next);
                  } else {
                    const moved = filtered[res.source.index];
                    const target = filtered[res.destination.index];
                    const fromIdx = todayItems.findIndex((i) => i.id === moved?.id);
                    const toIdx = todayItems.findIndex((i) => i.id === target?.id);
                    if (fromIdx === -1 || toIdx === -1) return;
                    const next = reorder(todayItems, fromIdx, toIdx);
                    t.reorderToday(next);
                  }
                }}
              >
                <Droppable droppableId="today">
                  {(provided) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className="max-h-[190px] overflow-y-auto"
                    >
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
            </div>
          </section>

          {/* Glass Flexible Tasks Card from 5-flexible.html */}
          <TemplatePicker
            templates={t.data.flexibleTemplates}
            todayItems={todayItems}
            categories={t.categories}
            onToggle={t.toggleTemplateInToday}
          />
        </motion.div>

        {/* Right Glass Timeline Card from 6-timeline.html */}
        <motion.aside
          key={`col-timeline-${mobileTab}`}
          initial={{ opacity: 0.65, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ type: "spring", stiffness: 320, damping: 30, mass: 0.75 }}
          className={`min-w-0 lg:sticky lg:top-6 ${mobileTab === "timeline" ? "block" : "hidden lg:block"}`}
        >
          <TodayTimeline
            tasks={todayItems}
            weeklyBlocks={todayWeeklyBlocks}
            calendarEvents={todayEvents}
            dayStartMin={dayStartMin}
            dayEndMin={dayEndMin}
            dayEndLabel={dayEndLabel}
            freeMinutes={freeMinutes}
            onPickFreeSlot={(start, end) => setCommandPrefill(`at ${start}–${end} `)}
            onBlockFreeSlot={(start, end, title) => {
              const sMin = parseTimeToMinutes(start);
              const eMin = parseTimeToMinutes(end);
              const diff = sMin !== null && eMin !== null && eMin > sMin ? eMin - sMin : 30;
              addTaskToToday(title || "Focus block", {
                startTime: start,
                endTime: end,
                duration: diff,
                source: "quick_capture",
              });
            }}
          />
        </motion.aside>
      </div>
    </div>
  );
}
