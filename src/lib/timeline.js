export function parseTimeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== "string" || !timeStr.includes(":")) return null;
  const [h, m] = timeStr.trim().split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

export function formatMinutesToTime(totalMinutes) {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const hh = String(Math.floor(clamped / 60)).padStart(2, "0");
  const mm = String(clamped % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * Builds a unified, chronologically sorted timeline for today combining:
 *  - timed tasks
 *  - today's weekly recurring blocks
 *  - today's calendar events
 * and marks any overlapping items with `hasConflict = true` and `conflictTitles`.
 */
export function buildDayTimeline({ tasks = [], weeklyBlocks = [], calendarEvents = [] }) {
  const items = [];

  for (const task of tasks) {
    // Calendar events are added cleanly in the dedicated calendarEvents loop below
    if (task.type === "calendar_event") continue;
    const startMin = parseTimeToMinutes(task.startTime);
    if (startMin === null) continue;
    const endMin =
      parseTimeToMinutes(task.endTime) ?? startMin + (Number(task.duration) || 30);
    items.push({
      id: `task-${task.id}`,
      rawId: task.id,
      kind: task.weeklyTaskId ? "weekly" : "task",
      title: task.title,
      startTime: formatMinutesToTime(startMin),
      endTime: formatMinutesToTime(endMin),
      startMin,
      endMin: Math.max(endMin, startMin + 15),
      completed: Boolean(task.completed),
      category: task.category || null,
    });
  }

  for (const block of weeklyBlocks) {
    // Avoid duplicating if an instance for this weekly block is already in timed tasks
    if (tasks.some((t) => t.weeklyTaskId === block.id && parseTimeToMinutes(t.startTime) !== null)) {
      continue;
    }
    const startMin = parseTimeToMinutes(block.startTime);
    if (startMin === null) continue;
    const endMin =
      parseTimeToMinutes(block.endTime) ?? startMin + (Number(block.duration) || 60);
    items.push({
      id: `weekly-${block.id}`,
      rawId: block.id,
      kind: "weekly",
      title: block.title,
      startTime: formatMinutesToTime(startMin),
      endTime: formatMinutesToTime(endMin),
      startMin,
      endMin: Math.max(endMin, startMin + 15),
      completed: false,
      category: block.category || null,
    });
  }

  for (const ev of calendarEvents) {
    if (ev.allDay) continue;
    const startMin = parseTimeToMinutes(ev.startTime);
    if (startMin === null) continue;
    const endMin = parseTimeToMinutes(ev.endTime) ?? startMin + 60;
    items.push({
      id: `event-${ev.id}`,
      rawId: ev.id,
      kind: "event",
      title: ev.title,
      startTime: formatMinutesToTime(startMin),
      endTime: formatMinutesToTime(endMin),
      startMin,
      endMin: Math.max(endMin, startMin + 15),
      completed: Boolean(ev.completed),
      category: null,
      color: ev.color || null,
    });
  }

  items.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);

  // Conflict detection (O(n^2) is tiny for a single day's items)
  return items.map((item, idx) => {
    const conflicts = [];
    for (let j = 0; j < items.length; j++) {
      if (idx === j) continue;
      const other = items[j];
      if (item.startMin < other.endMin && item.endMin > other.startMin) {
        conflicts.push(other.title);
      }
    }
    return {
      ...item,
      hasConflict: conflicts.length > 0,
      conflictTitles: conflicts,
    };
  });
}
