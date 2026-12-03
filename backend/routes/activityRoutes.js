import express from 'express';
import { getActivities } from '../controllers/activityController.js';
import { protect } from '../middleware/jwtMiddleware.js';
import { requireWorkspace } from '../middleware/workspaceMiddleware.js';

const router = express.Router();

router.use(protect, requireWorkspace);
router.get('/', getActivities);

export default router;
