import express from 'express';
import { body } from 'express-validator';
import {
  getGoals,
  createGoal,
  updateGoal,
  deleteGoal,
} from '../controllers/goalController.js';
import { GOAL_STATUSES, GOAL_TYPES } from '../models/goalModel.js';
import { protect } from '../middleware/jwtMiddleware.js';
import { requireWorkspace } from '../middleware/workspaceMiddleware.js';

const router = express.Router();

router.use(protect, requireWorkspace);

router.get('/', getGoals);

router.post(
  '/',
  [
    body('title')
      .trim()
      .notEmpty()
      .withMessage('Goal title is required')
      .isLength({ max: 160 }),
    body('description').optional().trim().isLength({ max: 2000 }),
    body('type').optional().isIn(GOAL_TYPES).withMessage('Invalid goal type'),
    body('status')
      .optional()
      .isIn(GOAL_STATUSES)
      .withMessage('Invalid goal status'),
    body('progress')
      .optional()
      .isInt({ min: 0, max: 100 })
      .withMessage('Progress must be between 0 and 100'),
    body('targetDate').optional({ values: 'falsy' }).isISO8601(),
    body('assignedTo').optional().isArray({ min: 1, max: 2 }),
  ],
  createGoal
);

router.put(
  '/:id',
  [
    body('title').optional().trim().notEmpty().isLength({ max: 160 }),
    body('description').optional().trim().isLength({ max: 2000 }),
    body('type').optional().isIn(GOAL_TYPES),
    body('status').optional().isIn(GOAL_STATUSES),
    body('progress').optional().isInt({ min: 0, max: 100 }),
    body('targetDate')
      .optional({ values: 'null' })
      .custom((v) => v === null || v === '' || !Number.isNaN(Date.parse(v))),
    body('assignedTo').optional().isArray({ min: 1, max: 2 }),
  ],
  updateGoal
);

router.delete('/:id', deleteGoal);

export default router;
