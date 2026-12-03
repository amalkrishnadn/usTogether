import express from 'express';
import {
  getDashboardData,
  getWeeklyReport,
} from '../controllers/dashboardController.js';
import { protect } from '../middleware/jwtMiddleware.js';
import { requireWorkspace } from '../middleware/workspaceMiddleware.js';

const router = express.Router();

router.use(protect, requireWorkspace);
router.get('/', getDashboardData);
router.get('/weekly-report', getWeeklyReport);

export default router;
