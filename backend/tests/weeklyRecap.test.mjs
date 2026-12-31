import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWeeklyRecap, dateKeyFormatter, shiftDateKey, validDateKey } from '../utils/weeklyRecap.js';

const completions = [
  { entityType: 'task', action: 'completed', entityId: 't1', entityTitle: 'One task', actor: 'a', createdAt: '2026-12-29T12:00:00Z' },
  { entityType: 'task', action: 'completed', entityId: 't1', entityTitle: 'One task', actor: 'b', createdAt: '2026-12-30T12:00:00Z' },
  { entityType: 'task', action: 'completed', entityId: 'purged', entityTitle: 'Retained history', actor: 'a', createdAt: '2026-12-24T20:00:00Z' },
  { entityType: 'task', action: 'completed', entityId: 'outside', entityTitle: 'Old history', actor: 'a', createdAt: '2026-12-24T12:00:00Z' },
  { entityType: 'goal', action: 'completed', entityId: 'g1', entityTitle: 'Goal win', actor: 'a', createdAt: '2026-12-30T14:00:00Z' },
  { entityType: 'goal', action: 'updated', entityId: 'g2', entityTitle: 'Not a win', actor: 'b', createdAt: '2026-12-30T14:00:00Z' },
];
const fixture = {
  end: '2026-12-31', timeZone: 'Asia/Kolkata',
  members: [{ _id: 'a', name: 'Demo A' }, { _id: 'b', name: 'Demo B' }],
  tasks: [
    { _id: 't1', title: 'One task', status: 'Completed', completedAt: '2026-12-30T12:00:00Z', completedBy: 'b' },
    { _id: 'fallback', title: 'Created completed', status: 'Completed', completedAt: '2026-12-31T00:00:00Z', completedBy: 'a' },
    { _id: 'undated', title: 'No completion date', status: 'Completed' },
    { _id: 'overdue', title: 'Overdue task', status: 'Pending', dueDate: '2026-12-28T00:00:00Z' },
    { _id: 'next', title: 'Next week', status: 'In Progress', dueDate: '2027-01-07T00:00:00Z' },
    { _id: 'later', title: 'Later', status: 'Pending', dueDate: '2027-01-08T00:00:00Z' },
  ],
  goals: [
    { _id: 'active', title: 'Plan goal', status: 'Active', targetDate: '2027-01-02T00:00:00Z', progress: 40 },
    { _id: 'paused', title: 'Paused goal', status: 'Paused', targetDate: '2027-01-02T00:00:00Z' },
  ],
  habits: [
    { _id: 'daily', title: 'Daily habit', assignedTo: ['a'], frequency: 'Daily' },
    { _id: 'weekly', title: 'Weekly habit', assignedTo: ['b'], frequency: 'Weekly', targetDaysPerWeek: 2 },
  ],
  logs: [
    ...['2026-12-27','2026-12-28','2026-12-29','2026-12-30'].map(dateKey => ({ habitId: 'daily', userId: 'a', dateKey })),
    { habitId: 'daily', userId: 'a', dateKey: '2026-12-30' },
    ...['2026-12-22','2026-12-24','2026-12-28','2026-12-29'].map(dateKey => ({ habitId: 'weekly', userId: 'b', dateKey })),
    { habitId: 'daily', userId: 'a', dateKey: '2027-01-01' },
  ],
  events: [
    { _id: 'e1', title: 'New Year Plan', startDate: '2026-12-31T21:00:00Z', endDate: '2026-12-31T22:00:00Z' },
    { _id: 'e2', title: 'Too late', startDate: '2027-01-07T21:00:00Z', endDate: '2027-01-07T22:00:00Z' },
  ],
  activities: completions,
};
test('recap counts unique completions, retained activity-only wins and valid completion fallback', () => {
  const r = buildWeeklyRecap(fixture);
  assert.equal(r.summary.tasksCompleted, 3);
  assert.deepEqual(r.wins.tasks.map(x => x.id), ['fallback', 't1', 'purged']);
  assert.equal(r.daily.reduce((n, d) => n + d.tasks, 0), 3);
  assert.equal(r.contributions.find(x => x.userId === 'a').tasks, 2);
  assert.equal(r.contributions.find(x => x.userId === 'b').tasks, 1);
  assert.equal(r.summary.goalMilestones, 1);
  assert.equal(r.period.start, '2026-12-25');
  assert.equal(r.daily[0].tasks, 1, 'UTC Dec 24 20:00 is Dec 25 locally');
});

test('recap counts unique in-range logs and computes daily/weekly streaks', () => {
  const r = buildWeeklyRecap(fixture);
  assert.equal(r.summary.habitCheckIns, 6);
  assert.equal(r.daily.reduce((n, d) => n + d.checkIns, 0), 6);
  assert.equal(r.streaks.items.find(s => s.habitId === 'daily').count, 4);
  assert.equal(r.streaks.items.find(s => s.habitId === 'weekly').count, 2);
  assert.equal(r.streaks.items.find(s => s.habitId === 'weekly').unit, 'week');
});

test('next seven days include carryover, non-completed tasks, active goals and local events only', () => {
  const r = buildWeeklyRecap(fixture);
  assert.equal(r.plan.start, '2027-01-01');
  assert.equal(r.plan.end, '2027-01-07');
  assert.deepEqual(r.plan.tasks.map(x => x.id), ['overdue', 'next']);
  assert(r.plan.tasks[0].overdue);
  assert.deepEqual(r.plan.events.map(x => x.id), ['e1']);
  assert.deepEqual(r.plan.goals.map(x => x.id), ['active']);
  assert.equal(r.summary.plannedItems, 4);
});

test('empty report has seven valid days, all zero, no fabricated wins', () => {
  const r = buildWeeklyRecap({ ...fixture, tasks: [], goals: [], habits: [], logs: [], events: [], activities: [] });
  assert.equal(r.daily.length, 7);
  assert.deepEqual(r.summary, { tasksCompleted: 0, habitCheckIns: 0, goalMilestones: 0, plannedItems: 0 });
  assert.equal(r.streaks.total, 0);
});

test('calendar helpers accept real dates and local time zone boundaries', () => {
  assert(validDateKey('2028-02-29'));
  assert(!validDateKey('2027-02-29'));
  assert.equal(shiftDateKey('2026-12-31', 1), '2027-01-01');
  assert.equal(dateKeyFormatter('Asia/Kolkata')('2026-12-31T19:00:00Z'), '2027-01-01');
  assert.throws(() => dateKeyFormatter('Not/AZone'));
});
