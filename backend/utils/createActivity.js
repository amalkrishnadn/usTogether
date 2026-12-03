import Activity from '../models/activityModel.js';
import { getIO } from '../sockets/socket.js';

/**
 * Persists an activity entry in MongoDB and broadcasts it to the workspace room.
 */
export const createActivity = async ({
  workspaceId,
  actor,
  action,
  entityType,
  entityId = null,
  entityTitle = '',
  message,
}) => {
  try {
    if (!workspaceId || !actor || !message) return null;

    const activity = await Activity.create({
      workspaceId,
      actor,
      action,
      entityType,
      entityId,
      entityTitle,
      message,
    });

    const populated = await Activity.findById(activity._id).populate(
      'actor',
      'name email avatar'
    );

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
