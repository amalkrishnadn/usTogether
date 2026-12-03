import Notification from '../models/notificationModel.js';
import { syncUpcomingReminders } from '../utils/createNotification.js';

// @desc    Get notifications for the authenticated user in their workspace
// @route   GET /api/notifications
// @access  Private (Workspace member)
export const getNotifications = async (req, res, next) => {
  try {
    await syncUpcomingReminders(req.workspaceId, req.user._id);

    const filter = {
      workspaceId: req.workspaceId,
      recipient: req.user._id,
    };

    const [notifications, unreadCount] = await Promise.all([
      Notification.find(filter)
        .populate('actor', 'name email avatar')
        .sort({ createdAt: -1 })
        .limit(50),
      Notification.countDocuments({ ...filter, isRead: false }),
    ]);

    return res.status(200).json({
      success: true,
      notifications,
      unreadCount,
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
      { new: true }
    ).populate('actor', 'name email avatar');

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found.',
      });
    }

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
    const deleted = await Notification.findOneAndDelete({
      _id: req.params.id,
      workspaceId: req.workspaceId,
      recipient: req.user._id,
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found.',
      });
    }

    return res.status(200).json({
      success: true,
      notificationId: deleted._id,
    });
  } catch (error) {
    next(error);
  }
};
