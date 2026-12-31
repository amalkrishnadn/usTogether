import Task from '../models/taskModel.js';
import Event from '../models/eventModel.js';
import Goal from '../models/goalModel.js';
import Habit from '../models/habitModel.js';
import HabitLog from '../models/habitLogModel.js';
import Activity from '../models/activityModel.js';
import User from '../models/userModel.js';
import { buildWeeklyRecap, dateKeyFormatter, shiftDateKey } from '../utils/weeklyRecap.js';

export async function getWeeklyRecap(req, res, next) {
  const timeZone = req.query.timeZone === undefined ? 'UTC' : req.query.timeZone;
  let end, start, planEnd;
  try {
    if (typeof timeZone !== 'string' || timeZone.length > 100 || !timeZone) throw new Error('Invalid timezone');
    end = dateKeyFormatter(timeZone)(new Date());
    start = shiftDateKey(end, -6);
    planEnd = shiftDateKey(end, 7);
  } catch {
    return res.status(400).json({ success: false, message: 'Choose a valid calendar time zone.' });
  }

  try {
    const workspaceId = req.workspaceId;
    // A one-day UTC margin accommodates local dates across supported time zones.
    // The pure report function then applies the exact local date range.
    const activityBounds = {
      $gte: new Date(shiftDateKey(start, -1) + 'T00:00:00.000Z'),
      $lt: new Date(shiftDateKey(end, 2) + 'T00:00:00.000Z'),
    };
    const eventBounds = {
      startDate: { $lt: new Date(shiftDateKey(planEnd, 2) + 'T00:00:00.000Z') },
      endDate: { $gte: new Date(end + 'T00:00:00.000Z') },
    };
    const [tasks, goals, habits, logs, events, activities, members] = await Promise.all([
      Task.find({ workspaceId, $or: [
        { status: { $ne: 'Completed' }, dueDate: { $ne: null, $lt: new Date(shiftDateKey(planEnd, 1) + 'T00:00:00.000Z') } },
        { status: 'Completed', completedAt: activityBounds },
      ] }).select('title status dueDate completedAt completedBy').lean(),
      Goal.find({ workspaceId, status: 'Active', targetDate: { $ne: null, $lt: new Date(shiftDateKey(planEnd, 1) + 'T00:00:00.000Z') } })
        .select('title status targetDate progress').lean(),
      Habit.find({ workspaceId }).select('title frequency targetDaysPerWeek assignedTo').lean(),
      HabitLog.find({ workspaceId, dateKey: { $lte: end } }).select('habitId userId dateKey').lean(),
      Event.find({ workspaceId, ...eventBounds }).select('title startDate endDate allDay').lean(),
      Activity.find({ workspaceId, entityType: { $in: ['task', 'goal'] }, action: 'completed', createdAt: activityBounds })
        .select('entityType entityId entityTitle action actor createdAt').lean(),
      User.find({ _id: { $in: req.workspace.members }, workspaceId }).select('name').lean(),
    ]);
    const report = buildWeeklyRecap({ end, timeZone, tasks, goals, habits, logs, events, activities, members });
    return res.status(200).json({ success: true, ...report });
  } catch (error) {
    next(error);
  }
}
