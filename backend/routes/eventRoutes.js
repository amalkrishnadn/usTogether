import express from 'express';
import { body } from 'express-validator';
import {
  getEvents,
  createEvent,
  updateEvent,
  deleteEvent,
} from '../controllers/eventController.js';
import { EVENT_CATEGORIES } from '../models/eventModel.js';
import { protect } from '../middleware/jwtMiddleware.js';
import { requireWorkspace } from '../middleware/workspaceMiddleware.js';

const router = express.Router();

router.use(protect, requireWorkspace);

router.get('/', getEvents);

router.post(
  '/',
  [
    body('title')
      .trim()
      .notEmpty()
      .withMessage('Event title is required')
      .isLength({ max: 160 })
      .withMessage('Event title cannot exceed 160 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 2000 })
      .withMessage('Description cannot exceed 2000 characters'),
    body('location')
      .optional()
      .trim()
      .isLength({ max: 200 })
      .withMessage('Location cannot exceed 200 characters'),
    body('startDate').notEmpty().withMessage('Start date is required').isISO8601(),
    body('endDate').optional({ values: 'falsy' }).isISO8601(),
    body('allDay').optional().isBoolean(),
    body('category')
      .optional()
      .isIn(EVENT_CATEGORIES)
      .withMessage('Invalid event category'),
    body('participants').optional().isArray({ min: 1, max: 2 }),
  ],
  createEvent
);

router.put(
  '/:id',
  [
    body('title')
      .optional()
      .trim()
      .notEmpty()
      .withMessage('Event title cannot be empty')
      .isLength({ max: 160 }),
    body('description').optional().trim().isLength({ max: 2000 }),
    body('location').optional().trim().isLength({ max: 200 }),
    body('startDate').optional().isISO8601(),
    body('endDate').optional().isISO8601(),
    body('allDay').optional().isBoolean(),
    body('category').optional().isIn(EVENT_CATEGORIES),
    body('participants').optional().isArray({ min: 1, max: 2 }),
  ],
  updateEvent
);

router.delete('/:id', deleteEvent);

export default router;
