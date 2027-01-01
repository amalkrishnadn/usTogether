import express from 'express';
import {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  markSectionRead,
  deleteNotification,
} from '../controllers/notificationController.js';
import { protect } from '../middleware/jwtMiddleware.js';
import { requireWorkspace } from '../middleware/workspaceMiddleware.js';

const router = express.Router();

router.use(protect, requireWorkspace);

router.get('/', getNotifications);
router.put('/read-all', markAllNotificationsRead);
router.put('/read-section', markSectionRead);
router.put('/:id/read', markNotificationRead);
router.delete('/:id', deleteNotification);

export default router;
