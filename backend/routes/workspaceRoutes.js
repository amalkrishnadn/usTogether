import express from 'express';
import { body } from 'express-validator';
import {
  createWorkspace,
  joinWorkspace,
  getWorkspace,
  updateWorkspace,
  generateWorkspaceInvite,
  verifyInviteCode,
} from '../controllers/workspaceController.js';
import { protect } from '../middleware/jwtMiddleware.js';
import { requireWorkspace } from '../middleware/workspaceMiddleware.js';

const router = express.Router();

router.get('/invite/:code', verifyInviteCode);

router.post(
  '/',
  protect,
  [
    body('name')
      .trim()
      .notEmpty()
      .withMessage('Workspace name is required')
      .isLength({ min: 2, max: 80 })
      .withMessage('Workspace name must be between 2 and 80 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 300 })
      .withMessage('Description cannot exceed 300 characters'),
    body('anniversaryDate').optional({ values: 'falsy' }).isISO8601(),
  ],
  createWorkspace
);

router.post(
  '/join',
  protect,
  [
    body('inviteCode')
      .trim()
      .notEmpty()
      .withMessage('Invitation code is required'),
  ],
  joinWorkspace
);

router.get('/', protect, requireWorkspace, getWorkspace);

router.put(
  '/',
  protect,
  requireWorkspace,
  [
    body('name')
      .optional()
      .trim()
      .isLength({ min: 2, max: 80 })
      .withMessage('Workspace name must be between 2 and 80 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 300 })
      .withMessage('Description cannot exceed 300 characters'),
    body('anniversaryDate').optional({ values: 'falsy' }).isISO8601(),
  ],
  updateWorkspace
);

router.post('/invite', protect, requireWorkspace, generateWorkspaceInvite);

export default router;
