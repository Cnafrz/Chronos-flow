import assert from "node:assert/strict";
import { buildDayTimeline } from "../src/lib/timeline.js";

const timeline = buildDayTimeline({
  tasks: [
    { id: "t1", title: "Morning Focus", startTime: "09:00", endTime: "10:00", completed: false },
    { id: "t2", title: "Lunch", startTime: "12:30", duration: 45, completed: true },
  ],
  weeklyBlocks: [
    { id: "w1", title: "Weekly Standup", startTime: "09:30", endTime: "10:15" },
  ],
  calendarEvents: [
    { id: "e1", title: "Dentist", startTime: "15:00", endTime: "16:00", allDay: false },
  ],
});

assert.equal(timeline.length, 4);
assert.equal(timeline[0].title, "Morning Focus");
assert.equal(timeline[0].hasConflict, true);
assert.deepEqual(timeline[0].conflictTitles, ["Weekly Standup"]);
assert.equal(timeline[1].title, "Weekly Standup");
assert.equal(timeline[1].hasConflict, true);
assert.equal(timeline[2].title, "Lunch");
assert.equal(timeline[2].hasConflict, false);
assert.equal(timeline[3].title, "Dentist");
assert.equal(timeline[3].hasConflict, false);

console.log("Timeline & conflict detection tests PASSED.");
