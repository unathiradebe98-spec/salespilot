export const enabledApprovedHome = (flag: string | undefined, layout: string | undefined) =>
  flag === "1" && layout === "original";

export const dayForHome = (now = new Date()) =>
  new Date(now.getTime() + 7200000).toISOString().slice(0, 10);

export function dueToday<T extends { due_at: string }>(tasks: T[], day: string) {
  const start = Date.parse(day + "T00:00:00+02:00");
  return tasks.filter(task => {
    const time = Date.parse(task.due_at);
    return time >= start && time < start + 86400000;
  });
}

export function visitProgress(visits: number, goal: number) {
  const safeGoal = Number.isFinite(goal) && goal > 0 ? goal : 1;
  const count = Number.isFinite(visits) ? Math.max(visits, 0) : 0;
  return { visits: count, goal: safeGoal, percent: Math.min(100, Math.round(count / safeGoal * 100)) };
}
