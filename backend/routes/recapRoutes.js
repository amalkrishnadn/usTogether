import express from 'express';
import { protect } from '../middleware/jwtMiddleware.js';
import { requireWorkspace } from '../middleware/workspaceMiddleware.js';
import { getWeeklyRecap } from '../controllers/recapController.js';

const router = express.Router();
router.use(protect, requireWorkspace);
router.get('/', getWeeklyRecap);

export default router;
