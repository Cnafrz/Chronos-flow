import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import {
  calendarMonthLabel,
  calendarSystem,
  getWeekdayNames,
  dateKey,
  monthGrid,
  prevMonth,
  nextMonth,
  isSameMonth,
  formatDayNumber,
  formatCalendarDate,
} from "@/lib/calendar";

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const CATEGORY_HEX = {
  programming: "#8B5CF6",
  music: "#EC4899",
  business: "#06B6D4",
  creative: "#F59E0B",
  personal: "#10B981",
};

function resolveColor(item, categories) {
  if (item?.color) return item.color;
  const key = String(item?.category || "").toLowerCase();
  const custom = (categories || []).find(
    (c) => c.id === item?.category || String(c.name || "").toLowerCase() === key
  );
  if (custom?.color && String(custom.color).startsWith("#")) return custom.color;
  return CATEGORY_HEX[key] || "#8B5CF6";
}

function hexToRgba(hex, alpha) {
  if (!hex || typeof hex !== "string" || !hex.startsWith("#")) {
    return `rgba(139, 92, 246, ${alpha})`;
  }
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  if (full.length !== 6) return `rgba(139, 92, 246, ${alpha})`;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const initialForm = (date) => ({
  title: "",
  description: "",
  category: "",
  color: "#8B5CF6",
  startDate: dateKey(date),
  endDate: dateKey(date),
  startTime: "",
  endTime: "",
  reminderMinutes: 30,
  priority: "medium",
});

export default function CalendarView() {
  const navigate = useNavigate();
  const { calendarEvents, tasks, categories, addCalendarEvent, deleteCalendarEvent, updateCalendarEvent, userProfile } = useAppStore();
  const [month, setMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [form, setForm] = useState(null);
  const agendaRef = useRef(null);

  const openDayAgenda = (day) => {
    setSelectedDate(day);
    window.requestAnimationFrame(() => {
      agendaRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  };

  const system = calendarSystem(userProfile?.settings);
  const isJalali = system === "jalali";
  const days = useMemo(() => monthGrid(month, system), [month, system]);
  const selectedKey = dateKey(selectedDate);
  const todayKeyStr = dateKey(new Date());

  const weeklyByDay = useMemo(() => {
    const map = {};
    for (const d of WEEKDAYS) map[d] = [];
    for (const t of tasks || []) {
      if (t.type === "weekly_recurring" && t.day_of_week && map[t.day_of_week]) {
        map[t.day_of_week].push(t);
      }
    }
    for (const d of WEEKDAYS) {
      map[d].sort((a, b) => String(a.startTime || "").localeCompare(String(b.startTime || "")));
    }
    return map;
  }, [tasks]);

  const selectedDow = WEEKDAYS[selectedDate.getDay()];
  const selectedWeekly = weeklyByDay[selectedDow] || [];
  const selectedEvents = calendarEvents.filter(
    (event) => event.startDate <= selectedKey && (event.endDate || event.startDate) >= selectedKey
  );

  const save = (event) => {
    event.preventDefault();
    if (!form.title.trim()) return;
    addCalendarEvent(form);
    setForm(null);
  };

  const exportICS = () => {
    const formatICSDate = (dateStr, timeStr) => {
      if (!dateStr) return null;
      const isoMatch = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
      let d;
      if (isoMatch) {
        const [, y, m, day] = isoMatch;
        d = new Date(Number(y), Number(m) - 1, Number(day), 0, 0, 0, 0);
      } else {
        d = new Date(dateStr);
      }
      if (Number.isNaN(d.getTime())) return null;
      if (timeStr && timeStr.includes(":")) {
        const [hours, mins] = timeStr.split(":").map(Number);
        d.setHours(Number.isFinite(hours) ? hours : 0, Number.isFinite(mins) ? mins : 0, 0, 0);
      }
      return d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    };

    let icsContent = "BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//ChronosFlow//EN\n";
    calendarEvents.forEach((event) => {
      const dtStart = formatICSDate(event.startDate, event.startTime);
      const dtEnd = formatICSDate(event.endDate || event.startDate, event.endTime);
      if (!dtStart) return;
      icsContent += "BEGIN:VEVENT\n";
      icsContent += `UID:${event.id}@chronosflow\n`;
      icsContent += `DTSTAMP:${formatICSDate(new Date().toISOString())}\n`;
      icsContent += `DTSTART:${dtStart}\n`;
      if (dtEnd) icsContent += `DTEND:${dtEnd}\n`;
      icsContent += `SUMMARY:${event.title}\n`;
      if (event.description) icsContent += `DESCRIPTION:${event.description.replace(/\n/g, "\\n")}\n`;
      icsContent += "END:VEVENT\n";
    });
    icsContent += "END:VCALENDAR";

    const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "chronosflow_calendar.ics";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-[26px] font-semibold tracking-[-0.025em] text-foreground">Calendar</h1>
          <p className="text-[12px] text-muted-foreground mt-0.5">
            Monthly events and recurring weekly blocks
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setMonth(now);
              setSelectedDate(now);
            }}
            className="cf-pill h-8 px-3.5 text-[12px] font-medium"
          >
            Today
          </button>
          <button type="button" onClick={exportICS} className="cf-pill h-8 px-3.5 text-[12px] font-medium">
            Export ICS
          </button>
          <button
            type="button"
            onClick={() => setForm(initialForm(selectedDate))}
            className="cf-btn-violet h-8 px-3.5 inline-flex items-center gap-1.5 text-[12.5px]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Event</span>
          </button>
        </div>
      </div>

      {/* Frosted Month Grid matching reference mockup */}
      <div className="cf-glass rounded-[20px] overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--cf-border-subtle)]">
          <button
            type="button"
            onClick={() => setMonth(prevMonth(month, system))}
            aria-label="Previous month"
            className="p-1.5 rounded-[10px] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <h2 className="font-heading font-semibold text-[15px] tracking-[-0.015em]">
            {calendarMonthLabel(month, system)}
          </h2>
          <button
            type="button"
            onClick={() => setMonth(nextMonth(month, system))}
            aria-label="Next month"
            className="p-1.5 rounded-[10px] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div dir={isJalali ? "rtl" : "ltr"} className="grid grid-cols-7 border-b border-[var(--cf-border-subtle)] bg-black/[0.015] dark:bg-white/[0.02]">
          {getWeekdayNames(system).map((day) => (
            <div key={day} className="py-2 text-center text-[11.5px] text-muted-foreground font-medium">
              {day}
            </div>
          ))}
        </div>

        <div dir={isJalali ? "rtl" : "ltr"} className="grid grid-cols-7">
          {days.map((day) => {
            const key = dateKey(day);
            const inCurrentMonth = isSameMonth(day, month, system);
            const isToday = key === todayKeyStr;
            const isSelected = key === selectedKey;
            const isPast = key < todayKeyStr;
            const dayEvents = calendarEvents.filter(
              (event) => event.startDate <= key && (event.endDate || event.startDate) >= key
            );
            // Hide recurring Weekly templates on past days to keep history calm
            const dayWeekly = isPast ? [] : weeklyByDay[WEEKDAYS[day.getDay()]] || [];
            const combined = [
              ...dayEvents.map((ev) => ({ kind: "event", item: ev })),
              ...dayWeekly.map((wk) => ({ kind: "weekly", item: wk })),
            ];
            const visible = combined.slice(0, 2);
            const overflowCount = Math.max(0, combined.length - 2);

            return (
              <div
                key={key}
                role="button"
                tabIndex={0}
                aria-current={isToday ? "date" : undefined}
                onClick={() => setSelectedDate(day)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedDate(day);
                  }
                }}
                className={`group relative min-h-[96px] sm:min-h-[112px] p-1.5 border-e border-b border-[var(--cf-border-subtle)] flex flex-col gap-1 text-start cursor-pointer transition-colors ${
                  !inCurrentMonth ? "opacity-35" : ""
                } ${
                  isToday
                    ? "bg-[#8B5CF6]/[0.09] ring-1 ring-inset ring-[#8B5CF6]/70"
                    : isSelected
                    ? "bg-black/[0.03] dark:bg-white/[0.045] ring-1 ring-inset ring-black/15 dark:ring-white/25"
                    : "hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                }`}
              >
                <div className="flex items-center justify-between gap-1 px-0.5">
                  <span
                    className={`text-[11.5px] tabular-nums leading-none ${
                      isToday ? "font-semibold text-[#6d28d9] dark:text-white" : "font-medium text-muted-foreground"
                    }`}
                  >
                    {formatDayNumber(day, system)}
                  </span>
                  {isToday && (
                    <span className="rounded-[5px] bg-[#8B5CF6]/20 border border-[#8B5CF6]/35 px-1.5 py-[1px] text-[9px] font-semibold text-[#6d28d9] dark:text-[#ddd6fe]">
                      Today
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-1 flex-1 min-w-0">
                  {visible.map(({ kind, item }) => {
                    const color = resolveColor(item, categories);
                    const timeStr = item.startTime
                      ? item.endTime
                        ? `${item.startTime}–${item.endTime}`
                        : item.startTime
                      : null;
                    return (
                      <div
                        key={`${kind}-${item.id}`}
                        onClick={(e) => {
                          if (kind === "weekly") {
                            e.stopPropagation();
                            navigate("/weekly");
                          }
                        }}
                        title={kind === "weekly" ? `${item.title} (Weekly — click to edit)` : item.title}
                        className="rounded-[7px] px-1.5 py-1 text-start min-w-0 border transition-opacity hover:opacity-90"
                        style={{
                          backgroundColor: hexToRgba(color, 0.16),
                          borderColor: hexToRgba(color, 0.42),
                        }}
                      >
                        <div className="flex items-center justify-between gap-1">
                          {timeStr ? (
                            <span dir="ltr" className="text-[9px] text-foreground/70 tabular-nums truncate">
                              {timeStr}
                            </span>
                          ) : (
                            <span className="text-[9px] text-foreground/60 truncate">
                              {kind === "weekly" ? "Weekly" : "Event"}
                            </span>
                          )}
                          {kind === "event" && item.completed && (
                            <Check className="w-2.5 h-2.5 text-foreground/80 shrink-0" />
                          )}
                        </div>
                        <p dir="auto" className="text-[10.5px] font-medium text-foreground truncate leading-tight mt-0.5">
                          {item.title}
                        </p>
                      </div>
                    );
                  })}

                  {overflowCount > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openDayAgenda(day);
                      }}
                      className="text-start text-[10px] font-medium text-[#7c3aed] dark:text-[#c4b5fd] hover:underline tabular-nums px-1 py-0.5 rounded-[5px] hover:bg-[#8B5CF6]/10 w-fit transition-colors"
                    >
                      +{overflowCount} more
                    </button>
                  )}

                  {combined.length === 0 && inCurrentMonth && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedDate(day);
                        setForm(initialForm(day));
                      }}
                      aria-label={`Add event on ${formatCalendarDate(day, system)}`}
                      className="mt-auto mb-auto mx-auto h-6 w-full max-w-[72px] rounded-[7px] border border-dashed border-black/15 dark:border-white/15 flex items-center justify-center text-muted-foreground opacity-0 group-hover:opacity-100 hover:border-[#8B5CF6]/60 hover:text-foreground transition-opacity"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Day Agenda */}
      <section ref={agendaRef} className="cf-glass rounded-[18px] p-4 space-y-3 scroll-mt-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold text-[14px]">
            {formatCalendarDate(selectedDate, system)}
            <span className="text-[11.5px] text-muted-foreground font-normal ms-2 tabular-nums">
              {selectedKey}
            </span>
          </h2>
          <button
            type="button"
            onClick={() => setForm(initialForm(selectedDate))}
            className="text-[12px] font-medium text-[#7c3aed] dark:text-[#c4b5fd] hover:underline"
          >
            + Add event
          </button>
        </div>

        <div className="space-y-2">
          {selectedEvents.map((event) => {
            const color = resolveColor(event, categories);
            return (
              <div
                key={event.id}
                className="flex items-center gap-3 rounded-[12px] border px-3.5 py-2.5"
                style={{
                  backgroundColor: hexToRgba(color, 0.12),
                  borderColor: hexToRgba(color, 0.34),
                }}
              >
                <input
                  type="checkbox"
                  checked={Boolean(event.completed)}
                  data-checked={event.completed ? "true" : "false"}
                  onChange={() => updateCalendarEvent(event.id, { completed: !event.completed })}
                  aria-label={event.title}
                  className="cf-checkbox"
                />
                <div className="flex-1 min-w-0">
                  <p dir="auto" className={`font-medium text-[13px] truncate ${event.completed ? "line-through opacity-60" : ""}`}>
                    {event.title}
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {event.startTime ? `${event.startTime}${event.endTime ? `–${event.endTime}` : ""}` : "All day"} · Event
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteCalendarEvent(event.id)}
                  aria-label={`Delete ${event.title}`}
                  className="p-1.5 rounded-[8px] text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}

          {selectedWeekly.map((wk) => {
            const color = resolveColor(wk, categories);
            return (
              <button
                key={wk.id}
                type="button"
                onClick={() => navigate("/weekly")}
                className="w-full text-start flex items-center gap-3 rounded-[12px] border px-3.5 py-2.5 transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: hexToRgba(color, 0.10),
                  borderColor: hexToRgba(color, 0.30),
                }}
              >
                <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                <div className="flex-1 min-w-0">
                  <p dir="auto" className="font-medium text-[13px] truncate">{wk.title}</p>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {wk.startTime ? `${wk.startTime}${wk.endTime ? `–${wk.endTime}` : ""}` : "Weekly"} · Weekly template
                  </p>
                </div>
                <span className="text-[11px] text-muted-foreground shrink-0">Edit in Weekly</span>
              </button>
            );
          })}

          {selectedEvents.length === 0 && selectedWeekly.length === 0 && (
            <p className="text-[12.5px] text-muted-foreground py-2">
              No events or weekly blocks on this day.
            </p>
          )}
        </div>
      </section>

      {form && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm p-4 overflow-y-auto">
          <form onSubmit={save} className="cf-glass max-w-lg mx-auto my-8 rounded-[20px] p-5 space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="font-semibold text-[15px]">New calendar event</h2>
              <button type="button" onClick={() => setForm(null)} aria-label="Close">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              required
              autoFocus
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Title"
              className="w-full rounded-[10px] border border-[var(--cf-border-default)] bg-black/[0.02] dark:bg-white/[0.04] p-2.5 text-[14px] outline-none focus:border-[var(--cf-mint-border)]"
            />
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Description"
              className="w-full rounded-[10px] border border-[var(--cf-border-default)] bg-black/[0.02] dark:bg-white/[0.04] p-2.5 text-[14px] outline-none focus:border-[var(--cf-mint-border)]"
            />
            <div className="grid grid-cols-2 gap-3">
              <label className="text-[12px] text-muted-foreground">
                Start date
                <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="mt-1 w-full border border-[var(--cf-border-default)] rounded-[10px] p-2 bg-transparent text-foreground" />
              </label>
              <label className="text-[12px] text-muted-foreground">
                End date
                <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className="mt-1 w-full border border-[var(--cf-border-default)] rounded-[10px] p-2 bg-transparent text-foreground" />
              </label>
              <label className="text-[12px] text-muted-foreground">
                Start time
                <input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="mt-1 w-full border border-[var(--cf-border-default)] rounded-[10px] p-2 bg-transparent text-foreground" />
              </label>
              <label className="text-[12px] text-muted-foreground">
                End time
                <input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="mt-1 w-full border border-[var(--cf-border-default)] rounded-[10px] p-2 bg-transparent text-foreground" />
              </label>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Category" className="border border-[var(--cf-border-default)] rounded-[10px] p-2 bg-transparent text-[13px]" />
              <input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="h-10 w-full rounded-[10px] cursor-pointer" />
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="border border-[var(--cf-border-default)] rounded-[10px] p-2 bg-transparent text-[13px]">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <button type="submit" className="cf-btn-violet w-full text-[13px]">Save event</button>
          </form>
        </div>
      )}
    </div>
  );
}
