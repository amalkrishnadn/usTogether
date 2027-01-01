import Notification from '../models/notificationModel.js';
import { syncUpcomingReminders } from '../utils/createNotification.js';
import { summarizeUnread, sectionFilter } from '../utils/notificationSections.js';
import { getIO } from '../sockets/socket.js';

const notifyChanged = (userId) => getIO()?.to(`user:${userId}`).emit('notification:changed');

// @desc    Get notifications for the authenticated user in their workspace
// @route   GET /api/notifications
// @access  Private (Workspace member)
export const getNotifications = async (req, res, next) => {
  try {
    await syncUpcomingReminders(req.workspaceId, req.user._id, req.query.dateKey, req.workspace);

    const filter = {
      workspaceId: req.workspaceId,
      recipient: req.user._id,
      actor: { $ne: req.user._id },
      dismissedAt: { $exists: false },
    };

    // One aggregation keeps the visible list and all unread section counts
    // consistent, including when there are more than 50 unread notifications.
    const [result] = await Notification.aggregate([
      { $match: filter },
      { $facet: {
        items: [{ $project: { pushPending: 0 } }, { $sort: { isRead: 1, createdAt: -1, _id: -1 } }, { $limit: 50 }],
        counts: [{ $match: { isRead: false } }, { $group: { _id: { entityType: '$entityType', link: '$link' }, count: { $sum: 1 } } }],
      } },
    ]);
    const notifications = await Notification.populate(result?.items || [], { path: 'actor', select: 'name email avatar' });
    return res.status(200).json({
      success: true,
      notifications,
      ...summarizeUnread(result?.counts),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark a single notification as read
// @route   PUT /api/notifications/:id/read
// @access  Private (Workspace member)
export const markNotificationRead = async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      {
        _id: req.params.id,
        workspaceId: req.workspaceId,
        recipient: req.user._id,
      },
      { $set: { isRead: true } },
      { returnDocument: 'after' }
    ).populate('actor', 'name email avatar');

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found.',
      });
    }

    notifyChanged(req.user._id);
    return res.status(200).json({
      success: true,
      notification,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark all notifications as read for the authenticated user
// @route   PUT /api/notifications/read-all
// @access  Private (Workspace member)
export const markAllNotificationsRead = async (req, res, next) => {
  try {
    await Notification.updateMany(
      {
        workspaceId: req.workspaceId,
        recipient: req.user._id,
        isRead: false,
      },
      { $set: { isRead: true } }
    );

    notifyChanged(req.user._id);
    return res.status(200).json({
      success: true,
      message: 'All notifications marked as read.',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a notification
// @route   DELETE /api/notifications/:id
// @access  Private (Workspace member)
export const deleteNotification = async (req, res, next) => {
  try {
    const filter = { _id: req.params.id, workspaceId: req.workspaceId, recipient: req.user._id };
    // Keep a hidden dedupe record so a dismissed anniversary alert cannot reappear.
    const deleted = await Notification.findOneAndUpdate(
      { ...filter, type: 'anniversary_reminder', dismissedAt: { $exists: false } },
      { $set: { dismissedAt: new Date(), isRead: true } }, { returnDocument: 'after' }
    ) || await Notification.findOneAndDelete({ ...filter, type: { $ne: 'anniversary_reminder' } });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found.',
      });
    }

    notifyChanged(req.user._id);
    return res.status(200).json({
      success: true,
      notificationId: deleted._id,
    });
  } catch (error) {
    next(error);
  }
};

// A section visit acknowledges every unread entry in that group, not just the 50 visible in the bell.
export const markSectionRead = async (req, res, next) => {
  try {
    const section = sectionFilter(req.body?.section);
    if (!section) return res.status(400).json({ success: false, message: 'Invalid notification section.' });
    const result = await Notification.updateMany({
      workspaceId: req.workspaceId, recipient: req.user._id, actor: { $ne: req.user._id },
      isRead: false, dismissedAt: { $exists: false }, ...section,
    }, { $set: { isRead: true } });
    if (result.modifiedCount) notifyChanged(req.user._id);
    return res.json({ success: true, marked: result.modifiedCount });
  } catch (error) { next(error); }
};
