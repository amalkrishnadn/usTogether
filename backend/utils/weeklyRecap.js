// All date-key arithmetic uses calendar dates, independent of DST.
export function shiftDateKey(key, days) {
  const date = new Date(key + 'T00:00:00.000Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
export function validDateKey(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const date = new Date(key + 'T00:00:00.000Z');
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === key;
}
export function dateKeyFormatter(timeZone = 'UTC') {
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
  return (value) => {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.valueOf())) return null;
    const parts = Object.fromEntries(fmt.formatToParts(date).map(({ type, value }) => [type, value]));
    return parts.year + '-' + parts.month + '-' + parts.day;
  };
}
const id = (item) => String(item?._id || item || '');
const inRange = (key, start, end) => Boolean(key && key >= start && key <= end);
const dueKey = (value) => value ? new Date(value).toISOString().slice(0, 10) : null;
const monday = (key) => {
  const day = new Date(key + 'T00:00:00Z').getUTCDay();
  return shiftDateKey(key, day === 0 ? -6 : 1 - day);
};

function streakFor(dates, habit, end) {
  if (habit.frequency !== 'Weekly') {
    let cursor = dates.has(end) ? end : shiftDateKey(end, -1);
    let count = 0;
    while (dates.has(cursor)) {
      count += 1;
      cursor = shiftDateKey(cursor, -1);
    }
    return { count, unit: 'day' };
  }
  const weeks = new Map();
  for (const key of dates) {
    const week = monday(key);
    weeks.set(week, (weeks.get(week) || 0) + 1);
  }
  const target = habit.targetDaysPerWeek || 1;
  let cursor = monday(end), count = 0;
  if ((weeks.get(cursor) || 0) < target) cursor = shiftDateKey(cursor, -7);
  while ((weeks.get(cursor) || 0) >= target) {
    count += 1;
    cursor = shiftDateKey(cursor, -7);
  }
  return { count, unit: 'week' };
}

/**
 * Produce a read-only digest from workspace-filtered source rows.
 * A unique task/goal with a logged complete action counts once per report.
 * Existing completed task rows without a retained completion activity can
 * supply their recorded completedAt. Reopening later does not erase a
 * completion achievement, and we never guess a missing completion time.
 */
export function buildWeeklyRecap({ end, timeZone, tasks, goals, habits, logs, events, activities, members }) {
  const start = shiftDateKey(end, -6);
  const planStart = shiftDateKey(end, 1);
  const planEnd = shiftDateKey(end, 7);
  const localKey = dateKeyFormatter(timeZone);
  const memberNames = new Map(members.map(m => [id(m), m.name]));
  const memberCounts = new Map(members.map(m => [id(m), { userId: id(m), name: m.name, tasks: 0, checkIns: 0 }]));
  const daily = new Map(Array.from({ length: 7 }, (_, i) => {
    const dateKey = shiftDateKey(start, i);
    return [dateKey, { dateKey, tasks: 0, checkIns: 0 }];
  }));

  const wins = { task: new Map(), goal: new Map() };
  for (const activity of activities) {
    const key = localKey(activity.createdAt);
    const group = wins[activity.entityType];
    const entityId = id(activity.entityId);
    if (!group || activity.action !== 'completed' || !entityId || !inRange(key, start, end)) continue;
    const previous = group.get(entityId);
    if (!previous || new Date(activity.createdAt) > new Date(previous.completedAt)) {
      group.set(entityId, {
        id: entityId,
        title: activity.entityTitle || (activity.entityType === 'task' ? 'Task' : 'Goal'),
        completedAt: activity.createdAt,
        dateKey: key,
        actor: memberNames.get(id(activity.actor)) || null,
        actorId: id(activity.actor),
      });
    }
  }
  for (const task of tasks) {
    const taskId = id(task);
    const key = localKey(task.completedAt);
    if (wins.task.has(taskId) || task.status !== 'Completed' || !inRange(key, start, end)) continue;
    wins.task.set(taskId, {
      id: taskId, title: task.title, completedAt: task.completedAt, dateKey: key,
      actor: memberNames.get(id(task.completedBy)) || null, actorId: id(task.completedBy),
    });
  }
  const latest = (map) => Array.from(map.values()).sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));
  const taskWins = latest(wins.task);
  const goalWins = latest(wins.goal);
  for (const win of taskWins) {
    daily.get(win.dateKey).tasks += 1;
    const member = memberCounts.get(win.actorId);
    if (member) member.tasks += 1;
  }
  // Ignore duplicate log rows and invalid dates; use actual stored date keys.
  const logSets = new Map();
  let checkIns = 0;
  for (const log of logs) {
    if (!validDateKey(log.dateKey) || log.dateKey > end) continue;
    const key = id(log.habitId) + ':' + id(log.userId);
    if (!logSets.has(key)) logSets.set(key, new Set());
    const set = logSets.get(key);
    if (set.has(log.dateKey)) continue;
    set.add(log.dateKey);
    if (inRange(log.dateKey, start, end)) {
      daily.get(log.dateKey).checkIns += 1;
      checkIns += 1;
      const member = memberCounts.get(id(log.userId));
      if (member) member.checkIns += 1;
    }
  }
  const streaks = [];
  for (const habit of habits) {
    for (const member of habit.assignedTo || []) {
      const memberId = id(member);
      const name = memberNames.get(memberId);
      if (!name) continue;
      const dates = logSets.get(id(habit) + ':' + memberId) || new Set();
      const streak = streakFor(dates, habit, end);
      if (streak.count > 0) streaks.push({ habitId: id(habit), title: habit.title, userId: memberId, name, ...streak });
    }
  }
  streaks.sort((a, b) => (b.count * (b.unit === 'week' ? 7 : 1)) - (a.count * (a.unit === 'week' ? 7 : 1)));

  const planTasks = tasks.filter(t => t.status !== 'Completed' && dueKey(t.dueDate) && dueKey(t.dueDate) <= planEnd)
    .map(t => ({ id: id(t), title: t.title, dateKey: dueKey(t.dueDate), kind: 'task', overdue: dueKey(t.dueDate) < end }))
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  const planGoals = goals.filter(g => g.status === 'Active' && dueKey(g.targetDate) && dueKey(g.targetDate) <= planEnd)
    .map(g => ({ id: id(g), title: g.title, dateKey: dueKey(g.targetDate), kind: 'goal', overdue: dueKey(g.targetDate) < end, progress: g.progress }))
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  const planEvents = events.map(e => ({ id: id(e), title: e.title, kind: 'event', dateKey: localKey(e.startDate), endKey: localKey(e.endDate),
    startDate: e.startDate, allDay: Boolean(e.allDay) }))
    .filter(e => e.dateKey && e.endKey && e.dateKey <= planEnd && e.endKey >= planStart)
    .sort((a, b) => new Date(a.startDate) - new Date(b.startDate));

  // Keep response compact while preserving exact count of all matching records.
  const milestone = (item) => ({ id: item.id, title: item.title, dateKey: item.dateKey, actor: item.actor });
  return {
    period: { start, end, timeZone },
    summary: { tasksCompleted: taskWins.length, habitCheckIns: checkIns, goalMilestones: goalWins.length, plannedItems: planTasks.length + planGoals.length + planEvents.length },
    daily: Array.from(daily.values()),
    contributions: Array.from(memberCounts.values()),
    wins: {
      tasks: taskWins.slice(0, 8).map(milestone),
      goals: goalWins.slice(0, 8).map(milestone),
    },
    streaks: { items: streaks.slice(0, 8), total: streaks.length },
    plan: {
      start: planStart, end: planEnd,
      tasks: planTasks.slice(0, 8), totalTasks: planTasks.length,
      events: planEvents.slice(0, 8), totalEvents: planEvents.length,
      goals: planGoals.slice(0, 8), totalGoals: planGoals.length,
    },
  };
}
