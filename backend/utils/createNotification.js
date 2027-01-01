import Notification from '../models/notificationModel.js';
import Task from '../models/taskModel.js';
import Event from '../models/eventModel.js';
import { getIO } from '../sockets/socket.js';
import { getTodayDateKey } from './workspaceHelpers.js';
import { getVapidConfig } from './webPush.js';
import { materializeRecurringTasks, recurrenceReferenceDate } from './taskRecurrence.js';
import { dateKeyInZone, relationshipCalendar, milestoneLabel } from './relationshipCalendar.js';

/**
 * Persists one or more notifications in MongoDB and emits them in real time
 * to each recipient's private socket room.
 */
export const createNotification = async ({
  workspaceId,
  recipient,
  actor = null,
  type,
  title,
  message,
  entityType = 'task',
  entityId = null,
  link = '/dashboard',
  dedupeKey,
}) => {
  try {
    if (!workspaceId || !recipient || !title || !message) return null;
    // System reminders have no actor. User-generated events must never notify themselves.
    if (actor && String(actor._id || actor) === String(recipient._id || recipient)) return null;

    const payload = {
      workspaceId,
      recipient,
      actor,
      type,
      title,
      message,
      entityType,
      entityId,
      link,
      ...(getVapidConfig() ? { pushPending: true } : {}),
    };
    if (dedupeKey) payload.dedupeKey = dedupeKey;

    const notification = await Notification.create(payload);
    // The durable push worker batches pending records; no network send on CRUD.
    const populated = await notification.populate(
      'actor',
      'name email avatar'
    );

    const io = getIO();
    if (io && populated) {
      io.to(`user:${recipient.toString()}`).emit(
        'notification:new',
        (() => { const item = populated.toObject(); delete item.pushPending; return item; })()
      );
    }

    return populated;
  } catch (error) {
    // Ignore duplicate reminder notifications
    if (error.code === 11000) return null;
    console.error('Notification creation error:', error.message);
    return null;
  }
};

/**
 * Generates persistent deadline & event reminder notifications once per day
 * when a task is due within 24 hours or an event starts within 24 hours.
 */
export const syncUpcomingReminders = async (workspaceId, userId, dateKey, workspace) => {
  try {
    const now = new Date();
    await materializeRecurringTasks(workspaceId, dateKey, now).catch(error => console.error('Recurring reminder task sync error:', error.message));
    const todayKey = getTodayDateKey(now);
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const tomorrowKey = getTodayDateKey(tomorrow);
    const startOfToday = new Date(`${todayKey}T00:00:00.000Z`);
    const endOfTomorrow = new Date(`${tomorrowKey}T23:59:59.999Z`);

    const [dueTasks, upcomingEvents] = await Promise.all([
      Task.find({
        workspaceId,
        assignedTo: userId,
        status: { $ne: 'Completed' },
        dueDate: { $gte: startOfToday, $lte: endOfTomorrow },
      }).lean(),
      Event.find({
        workspaceId,
        participants: userId,
        startDate: { $gte: now, $lte: tomorrow },
      }).lean(),
    ]);

    const reminders = [];
    const anniversaryKey = dateKeyInZone(workspace?.anniversaryDate);
    const milestoneDay = dateKeyInZone(recurrenceReferenceDate(dateKey, now));
    const milestone = workspace?.members?.length === 2 && relationshipCalendar(anniversaryKey, milestoneDay)?.celebrationMonths;
    if (milestone) {
      for (const member of workspace.members) {
        const recipient = String(member);
        reminders.push({
          workspaceId, recipient, type: 'anniversary_reminder',
          title: 'Happy ' + milestoneLabel(milestone) + '!',
          message: 'Celebrate another milestone together. ❤️',
          entityType: 'workspace', entityId: workspaceId, link: '/dashboard',
          dedupeKey: `anniversary:${workspaceId}:${recipient}:${milestoneDay}`,
        });
      }
    }
    for (const task of dueTasks) {
      const dueKey = new Date(task.dueDate).toISOString().slice(0, 10);
      const whenLabel = dueKey === todayKey ? 'today' : 'tomorrow';
      reminders.push({
        workspaceId,
        recipient: userId,
        type: 'task_deadline',
        title: 'Task deadline approaching',
        message: `"${task.title}" is due ${whenLabel}.`,
        entityType: 'task',
        entityId: task._id,
        link: '/tasks',
        dedupeKey: `task_deadline:${task._id}:${userId}:${todayKey}`,
      });
    }

    for (const event of upcomingEvents) {
      reminders.push({
        workspaceId,
        recipient: userId,
        type: 'event_reminder',
        title: 'Upcoming event reminder',
        message: `"${event.title}" is coming up within 24 hours.`,
        entityType: 'event',
        entityId: event._id,
        link: '/calendar',
        dedupeKey: `event_reminder:${event._id}:${userId}:${todayKey}`,
      });
    }
    if (!reminders.length) return;
    const existing = await Notification.find({ workspaceId, dedupeKey: { $in: reminders.map(r => r.dedupeKey) } }, 'dedupeKey').lean();
    const keys = new Set(existing.map(n => n.dedupeKey));
    // Dedupe key's existing unique index still handles concurrent GET requests.
    await Promise.all(reminders.filter(r => !keys.has(r.dedupeKey)).map(createNotification));
  } catch (error) {
    console.error('Reminder sync error:', error.message);
  }
};
