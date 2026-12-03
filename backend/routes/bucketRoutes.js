import express from 'express';
import { body } from 'express-validator';
import {
  getBucketItems,
  createBucketItem,
  updateBucketItem,
  deleteBucketItem,
} from '../controllers/bucketController.js';
import { BUCKET_CATEGORIES } from '../models/bucketModel.js';
import { protect } from '../middleware/jwtMiddleware.js';
import { requireWorkspace } from '../middleware/workspaceMiddleware.js';

const router = express.Router();

router.use(protect, requireWorkspace);

router.get('/', getBucketItems);

router.post(
  '/',
  [
    body('title')
      .trim()
      .notEmpty()
      .withMessage('Title is required')
      .isLength({ max: 160 }),
    body('description').optional().trim().isLength({ max: 1000 }),
    body('category').optional().isIn(BUCKET_CATEGORIES),
    body('location').optional().trim().isLength({ max: 200 }),
  ],
  createBucketItem
);

router.put(
  '/:id',
  [
    body('title').optional().trim().notEmpty().isLength({ max: 160 }),
    body('description').optional().trim().isLength({ max: 1000 }),
    body('category').optional().isIn(BUCKET_CATEGORIES),
    body('location').optional().trim().isLength({ max: 200 }),
    body('completed').optional().isBoolean(),
  ],
  updateBucketItem
);

router.delete('/:id', deleteBucketItem);

export default router;
