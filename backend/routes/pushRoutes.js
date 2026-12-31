import express from 'express';
import rateLimit from 'express-rate-limit';
import { protect } from '../middleware/jwtMiddleware.js';
import { requireWorkspace } from '../middleware/workspaceMiddleware.js';
import { getPushConfig, getPushStatus, subscribePush, unsubscribePush } from '../controllers/pushController.js';

const router = express.Router();
router.use(protect, requireWorkspace);
router.use(rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 30,
  keyGenerator: (req) => String(req.user._id),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many device notification requests. Try again shortly.' },
}));
router.get('/config', getPushConfig);
router.post('/status', getPushStatus);
router.post('/subscribe', subscribePush);
router.delete('/subscription', unsubscribePush);
export default router;
