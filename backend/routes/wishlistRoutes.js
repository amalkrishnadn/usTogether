import express from 'express';
import { body } from 'express-validator';
import {
  getWishlistItems,
  createWishlistItem,
  updateWishlistItem,
  deleteWishlistItem,
} from '../controllers/wishlistController.js';
import { WISHLIST_KINDS } from '../models/wishlistModel.js';
import { protect } from '../middleware/jwtMiddleware.js';
import { requireWorkspace } from '../middleware/workspaceMiddleware.js';

const router = express.Router();

router.use(protect, requireWorkspace);

router.get('/', getWishlistItems);

router.post(
  '/',
  [
    body('title')
      .trim()
      .notEmpty()
      .withMessage('Title is required')
      .isLength({ max: 160 }),
    body('description').optional().trim().isLength({ max: 1000 }),
    body('link')
      .optional({ values: 'falsy' })
      .trim()
      .isURL({ protocols: ['http', 'https'], require_protocol: true })
      .withMessage('Link must be a valid URL starting with http:// or https://'),
    body('kind').optional().isIn(WISHLIST_KINDS),
    body('estimatedPrice').optional().trim().isLength({ max: 40 }),
  ],
  createWishlistItem
);

router.put(
  '/:id',
  [
    body('title').optional().trim().notEmpty().isLength({ max: 160 }),
    body('description').optional().trim().isLength({ max: 1000 }),
    body('link')
      .optional({ values: 'falsy' })
      .trim()
      .isURL({ protocols: ['http', 'https'], require_protocol: true })
      .withMessage('Link must be a valid URL starting with http:// or https://'),
    body('kind').optional().isIn(WISHLIST_KINDS),
    body('estimatedPrice').optional().trim().isLength({ max: 40 }),
    body('acquired').optional().isBoolean(),
  ],
  updateWishlistItem
);

router.delete('/:id', deleteWishlistItem);

export default router;
