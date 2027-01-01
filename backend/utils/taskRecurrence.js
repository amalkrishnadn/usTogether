import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import Task from '../models/taskModel.js';
import TaskRepeatSeries from '../models/taskRepeatSeriesModel.js';
import { getIO } from '../sockets/socket.js';

const DAY = 86400000;
export const utcDate = value => {
  const date = new Date(value);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
};
// A browser may be one calendar day ahead/behind UTC depending on its
// timezone. Do not let arbitrary caller-supplied dates generate future records.
export function recurrenceReferenceDate(dateKey, now = new Date()) {
  const utcNow = utcDate(now);
  if (typeof dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return utcNow;
  const candidate = new Date(dateKey + 'T00:00:00.000Z');
  if (!Number.isFinite(candidate.getTime()) || candidate.toISOString().slice(0,10) !== dateKey ||
      Math.abs(candidate - utcNow) > DAY) return utcNow;
  return candidate;
}
function monthlyAt(date, offset, anchorDay) {
  const first = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(anchorDay, lastDay));
  return first;
}
export function nextOccurrence(date, frequency, anchorDay = date.getUTCDate()) {
  if (frequency === 'daily' || frequency === 'weekly') return new Date(utcDate(date).getTime() + (frequency === 'weekly' ? 7 : 1) * DAY);
  if (frequency === 'monthly') return monthlyAt(utcDate(date), 1, anchorDay);
  throw new Error('Invalid recurrence frequency');
}
// Return the latest due occurrence (not a flood of missed dates). A past
// unfinished occurrence remains visible; an untouched old series catches up once.
export function latestDueOccurrence(next, today, frequency, anchorDay) {
  const start = utcDate(next), now = utcDate(today);
  if (start > now) return null;
  if (frequency === 'daily' || frequency === 'weekly') {
    const interval = (frequency === 'weekly' ? 7 : 1) * DAY;
    return new Date(start.getTime() + Math.floor((now - start) / interval) * interval);
  }
  if (frequency === 'monthly') {
    let diff = (now.getUTCFullYear() - start.getUTCFullYear()) * 12 + now.getUTCMonth() - start.getUTCMonth();
    let result = monthlyAt(start, diff, anchorDay);
    if (result > now) result = monthlyAt(start, --diff, anchorDay);
    return result < start ? start : result;
  }
  throw new Error('Invalid recurrence frequency');
}
export function nextAfterToday(dueDate, frequency, anchorDay, today = new Date()) {
  const latest = latestDueOccurrence(dueDate, today, frequency, anchorDay);
  return nextOccurrence(latest || utcDate(dueDate), frequency, anchorDay);
}
export function occurrenceId(seriesId, dueDate) {
  return new mongoose.Types.ObjectId(createHash('sha256').update(`${seriesId}:${utcDate(dueDate).toISOString().slice(0, 10)}`).digest('hex').slice(0, 24));
}
export const seriesTemplate = task => ({
  title: task.title,
  description: task.description || '',
  assignedTo: task.assignedTo,
  createdBy: task.createdBy,
  priority: task.priority,
  category: task.category,
});
export const SERIES_POPULATE = { path: 'repeatSeriesId', select: 'frequency active nextDueDate' };
const TASK_POPULATE = [
  { path: 'createdBy', select: 'name email avatar' },
  { path: 'assignedTo', select: 'name email avatar' },
  { path: 'completedBy', select: 'name email avatar' },
  SERIES_POPULATE,
];
export function emitSeriesChange(workspaceId) {
  getIO()?.to(`workspace:${workspaceId}`).emit('task:series-changed');
}
export async function materializeRecurringTasks(workspaceId, dateKey, now = new Date()) {
  const today = recurrenceReferenceDate(dateKey, now);
  const schedules = await TaskRepeatSeries.find({ workspaceId, $or: [
    { active: true, nextDueDate: { $lte: today } },
    { 'pendingOccurrence.dueDate': { $exists: true } },
  ] }).lean();
  for (let series of schedules) {
    if (!series.pendingOccurrence) {
      const due = latestDueOccurrence(series.nextDueDate, today, series.frequency, series.anchorDay);
      if (!due) continue;
      // Claim exactly one occurrence and persist its template before generating.
      // A concurrent stop/edit wins or loses this atomic claim cleanly; already
      // claimed (currently due) occurrences finish, future claims cannot start.
      series = await TaskRepeatSeries.findOneAndUpdate({
        _id: series._id, workspaceId, active: true, nextDueDate: series.nextDueDate,
        revision: series.revision, 'pendingOccurrence.dueDate': { $exists: false },
      }, { $set: {
        pendingOccurrence: { dueDate: due, template: seriesTemplate(series) },
        nextDueDate: nextOccurrence(due, series.frequency, series.anchorDay),
      }, $inc: { revision: 1 } }, { returnDocument: 'after', runValidators: true }).lean();
      if (!series) continue;
    }
    const { dueDate: due, template } = series.pendingOccurrence;
    const _id = occurrenceId(series._id, due);
    // No update of existing occurrence. Deterministic _id is a durable unique
    // guarantee, even across concurrent reads or retry after server restart.
    const filter = { _id, workspaceId, repeatSeriesId: series._id };
    let created = false;
    try {
      const result = await Task.updateOne(filter, { $setOnInsert: {
        ...seriesTemplate(template), workspaceId, repeatSeriesId: series._id,
        dueDate: due, status: 'Pending', completedAt: null, completedBy: null,
        createdAt: now, updatedAt: now,
      } }, { upsert: true, runValidators: true, timestamps: false });
      created = result.upsertedCount === 1;
    } catch (error) {
      if (error.code !== 11000 || !(await Task.exists(filter))) throw error;
    }
    // A crash after the claim or after the upsert is recovered from the durable
    // pending snapshot, rather than a completed Task which may expire.
    const cleared = await TaskRepeatSeries.updateOne(
      { _id: series._id, workspaceId, 'pendingOccurrence.dueDate': due },
      { $unset: { pendingOccurrence: '' } },
    );
    if (created) {
      const task = await Task.findOne(filter).populate(TASK_POPULATE).lean();
      if (task) getIO()?.to(`workspace:${workspaceId}`).emit('task:created', task);
    }
    if (cleared.modifiedCount) emitSeriesChange(workspaceId);
  }
}
