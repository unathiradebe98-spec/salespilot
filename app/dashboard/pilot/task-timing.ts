export type PilotTaskTiming = "overdue" | "today" | "later";

const johannesburgDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Johannesburg",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function pilotTaskTiming(dueAt: string, now = new Date()): PilotTaskTiming {
  const due = new Date(dueAt);
  if (!Number.isFinite(due.getTime())) return "later";
  const dueDay = johannesburgDay.format(due);
  const currentDay = johannesburgDay.format(now);
  return dueDay < currentDay ? "overdue" : dueDay === currentDay ? "today" : "later";
}
