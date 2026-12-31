import express from 'express';
import { protect } from '../middleware/jwtMiddleware.js';
import { requireWorkspace } from '../middleware/workspaceMiddleware.js';
import { getShoppingItems, createShoppingItem, updateShoppingItem, deleteShoppingItem } from '../controllers/shoppingController.js';

const router = express.Router();
router.use(protect, requireWorkspace);
router.get('/', getShoppingItems);
router.post('/', createShoppingItem);
router.put('/:id', updateShoppingItem);
router.delete('/:id', deleteShoppingItem);
export default router;
