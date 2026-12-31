import express from 'express';
import { body } from 'express-validator';
import {
  getTasks,
  createTask,
  updateTask,
  deleteTask,
  stopRepeatSeries,
} from '../controllers/taskController.js';
import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from '../models/taskModel.js';
import { REPEAT_FREQUENCIES } from '../models/taskRepeatSeriesModel.js';
import { protect } from '../middleware/jwtMiddleware.js';
import { requireWorkspace } from '../middleware/workspaceMiddleware.js';

const router = express.Router();

router.use(protect, requireWorkspace);

router.get('/', getTasks);

router.post(
  '/',
  [
    body('title')
      .trim()
      .notEmpty()
      .withMessage('Task title is required')
      .isLength({ max: 160 })
      .withMessage('Task title cannot exceed 160 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 2000 })
      .withMessage('Description cannot exceed 2000 characters'),
    body('priority')
      .optional()
      .isIn(TASK_PRIORITIES)
      .withMessage('Invalid priority value'),
    body('status')
      .optional()
      .isIn(TASK_STATUSES)
      .withMessage('Invalid status value'),
    body('category')
      .optional()
      .isIn(TASK_CATEGORIES)
      .withMessage('Invalid category value'),
    body('dueDate')
      .optional({ values: 'falsy' })
      .isISO8601()
      .withMessage('Invalid due date'),
    body('repeat').optional().isIn(['none', ...REPEAT_FREQUENCIES]).withMessage('Invalid repeat frequency'),
    body('assignedTo')
      .optional()
      .isArray({ min: 1, max: 2 })
      .withMessage('Assigned users must be an array of 1 or 2 members'),
  ],
  createTask
);

router.put(
  '/:id',
  [
    body('title')
      .optional()
      .trim()
      .notEmpty()
      .withMessage('Task title cannot be empty')
      .isLength({ max: 160 })
      .withMessage('Task title cannot exceed 160 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 2000 })
      .withMessage('Description cannot exceed 2000 characters'),
    body('priority')
      .optional()
      .isIn(TASK_PRIORITIES)
      .withMessage('Invalid priority value'),
    body('status')
      .optional()
      .isIn(TASK_STATUSES)
      .withMessage('Invalid status value'),
    body('category')
      .optional()
      .isIn(TASK_CATEGORIES)
      .withMessage('Invalid category value'),
    body('dueDate')
      .optional({ values: 'null' })
      .custom((value) => {
        if (value === null || value === '') return true;
        return !Number.isNaN(Date.parse(value));
      })
      .withMessage('Invalid due date'),
    body('repeat').optional().isIn(['none', ...REPEAT_FREQUENCIES]).withMessage('Invalid repeat frequency'),
    body('assignedTo')
      .optional()
      .isArray({ min: 1, max: 2 })
      .withMessage('Assigned users must be an array of 1 or 2 members'),
  ],
  updateTask
);

router.patch('/repeat-series/:id/stop', stopRepeatSeries);
router.delete('/:id', deleteTask);

export default router;
