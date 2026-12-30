import Activity from '../models/activityModel.js';
import { getIO } from '../sockets/socket.js';
import { createNotification } from './createNotification.js';
import { notificationDetails } from './notificationSections.js';

/**
 * Persists an activity entry in MongoDB and broadcasts it to the workspace room.
 */
export const createActivity = async ({
  workspaceId,
  actor,
  members = [],
  action,
  entityType,
  entityId = null,
  entityTitle = '',
  message,
}) => {
  try {
    if (!workspaceId || !actor || !message) return null;

    const activity = new Activity({
      workspaceId,
      actor,
      action,
      entityType,
      entityId,
      entityTitle,
      message,
    });

    const actorId = String(actor?._id || actor);
    // All members come from the authenticated workspace (not the request body).
    // The actor already sees their own action; only the other member is notified.
    const recipients = [...new Set(members.map(member => String(member?._id || member)))].filter(id => id && id !== actorId);
    const { title, link } = notificationDetails(entityType, action);
    const [populated] = await Promise.all([
      activity.save().then(saved => saved.populate('actor', 'name email avatar')),
      ...recipients.map(recipient => createNotification({
        workspaceId, recipient, actor, type: 'workspace_activity', title, message,
        entityType, entityId, link, dedupeKey: `activity:${activity._id}:${recipient}`,
      })),
    ]);

    const io = getIO();
    if (io && populated) {
      io.to(`workspace:${workspaceId.toString()}`).emit(
        'activity:created',
        populated
      );
    }

    return populated;
  } catch (error) {
    console.error('Activity logging error:', error.message);
    return null;
  }
};
