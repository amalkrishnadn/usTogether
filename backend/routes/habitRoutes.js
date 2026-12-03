import express from 'express';
import { body } from 'express-validator';
import {
  getHabits,
  createHabit,
  updateHabit,
  deleteHabit,
  checkInHabit,
  undoCheckInHabit,
} from '../controllers/habitController.js';
import { HABIT_FREQUENCIES } from '../models/habitModel.js';
import { protect } from '../middleware/jwtMiddleware.js';
import { requireWorkspace } from '../middleware/workspaceMiddleware.js';

const router = express.Router();

router.use(protect, requireWorkspace);

router.get('/', getHabits);

router.post(
  '/',
  [
    body('title')
      .trim()
      .notEmpty()
      .withMessage('Habit title is required')
      .isLength({ max: 140 }),
    body('description').optional().trim().isLength({ max: 500 }),
    body('frequency')
      .optional()
      .isIn(HABIT_FREQUENCIES)
      .withMessage('Invalid frequency'),
    body('targetDaysPerWeek')
      .optional()
      .isInt({ min: 1, max: 7 })
      .withMessage('Target days per week must be between 1 and 7'),
    body('assignedTo').optional().isArray({ min: 1, max: 2 }),
  ],
  createHabit
);

router.put(
  '/:id',
  [
    body('title').optional().trim().notEmpty().isLength({ max: 140 }),
    body('description').optional().trim().isLength({ max: 500 }),
    body('frequency').optional().isIn(HABIT_FREQUENCIES),
    body('targetDaysPerWeek').optional().isInt({ min: 1, max: 7 }),
    body('assignedTo').optional().isArray({ min: 1, max: 2 }),
  ],
  updateHabit
);

router.delete('/:id', deleteHabit);

router.post('/:id/checkin', checkInHabit);
router.delete('/:id/checkin', undoCheckInHabit);

export default router;
