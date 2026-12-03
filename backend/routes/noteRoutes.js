import express from 'express';
import { body } from 'express-validator';
import {
  getNotes,
  createNote,
  updateNote,
  deleteNote,
} from '../controllers/noteController.js';
import { protect } from '../middleware/jwtMiddleware.js';
import { requireWorkspace } from '../middleware/workspaceMiddleware.js';

const router = express.Router();

router.use(protect, requireWorkspace);

router.get('/', getNotes);

router.post(
  '/',
  [
    body('title')
      .trim()
      .notEmpty()
      .withMessage('Note title is required')
      .isLength({ max: 160 }),
    body('content').optional().trim().isLength({ max: 10000 }),
    body('pinned').optional().isBoolean(),
  ],
  createNote
);

router.put(
  '/:id',
  [
    body('title').optional().trim().notEmpty().isLength({ max: 160 }),
    body('content').optional().trim().isLength({ max: 10000 }),
    body('pinned').optional().isBoolean(),
  ],
  updateNote
);

router.delete('/:id', deleteNote);

export default router;
