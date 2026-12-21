import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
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
  formatCalendarDate
} from "@/lib/calendar";

const initialForm = (date) => ({ title: "", description: "", category: "", color: "#0B7A67", startDate: dateKey(date), endDate: dateKey(date), startTime: "", endTime: "", reminderMinutes: 30, priority: "medium" });

export default function CalendarView() {
  const { calendarEvents, addCalendarEvent, deleteCalendarEvent, userProfile } = useAppStore();
  const [month, setMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [form, setForm] = useState(null);
  const system = calendarSystem(userProfile?.settings);
  const isJalali = system === "jalali";
  const days = useMemo(() => monthGrid(month, system), [month, system]);
  const selectedKey = dateKey(selectedDate);
  const todayKeyStr = dateKey(new Date());
  const selectedEvents = calendarEvents.filter((event) => event.startDate <= selectedKey && (event.endDate || event.startDate) >= selectedKey);
  const save = (event) => { event.preventDefault(); if (!form.title.trim()) return; addCalendarEvent(form); setForm(null); };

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
    calendarEvents.forEach(event => {
      const dtStart = formatICSDate(event.startDate, event.startTime);
      const dtEnd = formatICSDate(event.endDate || event.startDate, event.endTime);
      
      if (!dtStart) return;
      icsContent += "BEGIN:VEVENT\n";
      icsContent += `UID:${event.id}@chronosflow\n`;
      icsContent += `DTSTAMP:${formatICSDate(new Date().toISOString())}\n`;
      icsContent += `DTSTART:${dtStart}\n`;
      if (dtEnd) icsContent += `DTEND:${dtEnd}\n`;
      icsContent += `SUMMARY:${event.title}\n`;
      if (event.description) icsContent += `DESCRIPTION:${event.description.replace(/\n/g, '\\n')}\n`;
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

  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight text-foreground">Calendar</h1>
      </div>
      <div className="flex items-center gap-2">
        <button onClick={exportICS} className="inline-flex items-center gap-2 rounded-[8px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] px-3.5 py-2 text-[13px] font-medium text-foreground hover:bg-[var(--cf-surface-2)] transition-colors">Export ICS</button>
        <button onClick={() => setForm(initialForm(selectedDate))} className="inline-flex items-center gap-1.5 rounded-[8px] bg-[var(--cf-mint)] text-[var(--cf-mint-ink)] px-4 py-2 text-[13px] font-semibold hover:opacity-90 transition-opacity"><Plus className="w-4 h-4" />Event</button>
      </div>
    </div>
    <div className="rounded-[16px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] overflow-hidden">
      <div className="flex items-center justify-between p-4 border-b border-[var(--cf-border-subtle)]">
        <button type="button" onClick={() => setMonth(prevMonth(month, system))} aria-label="Previous month" className="p-1.5 rounded-[10px] hover:bg-[var(--cf-surface-2)] transition-colors"><ChevronLeft className="w-5 h-5" /></button>
        <h2 className="font-semibold text-base sm:text-lg">{calendarMonthLabel(month, system)}</h2>
        <button type="button" onClick={() => setMonth(nextMonth(month, system))} aria-label="Next month" className="p-1.5 rounded-[10px] hover:bg-[var(--cf-surface-2)] transition-colors"><ChevronRight className="w-5 h-5" /></button>
      </div>
      <div dir={isJalali ? "rtl" : "ltr"} className="grid grid-cols-7 border-b border-[var(--cf-border-subtle)]">
        {getWeekdayNames(system).map((day) => <div key={day} className="py-2 text-center text-xs text-muted-foreground font-medium">{day}</div>)}
      </div>
      <div dir={isJalali ? "rtl" : "ltr"} className="grid grid-cols-7">
        {days.map((day) => {
          const key = dateKey(day);
          const inCurrentMonth = isSameMonth(day, month, system);
          const isToday = key === todayKeyStr;
          const isSelected = key === selectedKey;
          const events = calendarEvents.filter((event) => event.startDate <= key && (event.endDate || event.startDate) >= key);
          return (
            <button
              key={key}
              type="button"
              aria-current={isToday ? "date" : undefined}
              onClick={() => setSelectedDate(day)}
              className={`min-h-20 sm:min-h-24 text-start p-1.5 border-e border-b border-[var(--cf-border-subtle)] hover:bg-[var(--cf-surface-2)] transition-colors ${
                !inCurrentMonth ? "opacity-35" : ""
              } ${
                isSelected
                  ? "bg-[var(--cf-mint-soft)] ring-1 ring-inset ring-[var(--cf-mint)]"
                  : isToday
                  ? "bg-[var(--cf-surface-2)]/70"
                  : ""
              }`}
            >
              <span
                className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-medium tabular-nums ${
                  isToday
                    ? "bg-[var(--cf-mint)] text-[var(--cf-mint-ink)] font-semibold"
                    : ""
                }`}
              >
                {formatDayNumber(day, system)}
              </span>
              {events.slice(0, 2).map((event) => (
                <span
                  key={event.id}
                  className="block truncate text-[10px] mt-1 rounded px-1 text-white"
                  style={{ backgroundColor: event.color || "#0B7A67" }}
                >
                  {event.title}
                </span>
              ))}
            </button>
          );
        })}
      </div>
    </div>
    <section className="mt-6 rounded-2xl border bg-card p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-base">
          {formatCalendarDate(selectedDate, system)}
          <span className="text-xs text-muted-foreground font-normal ml-2">({selectedKey})</span>
        </h2>
      </div>
      <div className="mt-3 space-y-2">
        {selectedEvents.length ? selectedEvents.map((event) => (
          <div key={event.id} className="flex items-center gap-3 rounded-lg bg-muted p-3">
            <span className="w-2 h-8 rounded" style={{ backgroundColor: event.color }} />
            <div className="flex-1">
              <p className="font-medium text-sm">{event.title}</p>
              <p className="text-xs text-muted-foreground">{event.startTime || "All day"} · {event.priority} priority</p>
            </div>
            <button type="button" onClick={() => deleteCalendarEvent(event.id)} className="p-1 hover:text-destructive transition-colors">
              <X className="w-4 h-4 text-destructive" />
            </button>
          </div>
        )) : <p className="text-sm text-muted-foreground">No events for this day.</p>}
      </div>
    </section>
    {form && <div className="fixed inset-0 z-50 bg-black/40 p-4 overflow-y-auto"><form onSubmit={save} className="max-w-lg mx-auto my-8 rounded-2xl bg-card p-5 space-y-3"><div className="flex justify-between"><h2 className="font-semibold">New calendar event</h2><button type="button" onClick={() => setForm(null)}><X /></button></div><input required autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Title" className="w-full rounded-md border bg-transparent p-2" /><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Description" className="w-full rounded-md border bg-transparent p-2" /><div className="grid grid-cols-2 gap-3"><label className="text-sm">Start date<input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="mt-1 w-full border rounded p-2 bg-transparent" /></label><label className="text-sm">End date<input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className="mt-1 w-full border rounded p-2 bg-transparent" /></label><label className="text-sm">Start time<input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="mt-1 w-full border rounded p-2 bg-transparent" /></label><label className="text-sm">End time<input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="mt-1 w-full border rounded p-2 bg-transparent" /></label></div><div className="grid grid-cols-3 gap-3"><input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Category" className="border rounded p-2 bg-transparent" /><input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="h-10 w-full" /><select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="border rounded p-2 bg-transparent"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></div><button className="w-full rounded-lg bg-primary py-2 text-primary-foreground">Save event</button></form></div>}
  </div>;
}
