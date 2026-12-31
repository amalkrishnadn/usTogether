import express from 'express';
import { protect } from '../middleware/jwtMiddleware.js';
import { requireWorkspace } from '../middleware/workspaceMiddleware.js';
import { getCheckins, saveCheckin, deleteCheckin, getMemories, createMemory, updateMemory, deleteMemory } from '../controllers/togetherController.js';

const router = express.Router();
router.use(protect, requireWorkspace);
router.get('/checkins', getCheckins);
router.put('/checkins/:dateKey', saveCheckin);
router.delete('/checkins/:dateKey', deleteCheckin);
router.get('/memories', getMemories);
router.post('/memories', createMemory);
router.put('/memories/:id', updateMemory);
router.delete('/memories/:id', deleteMemory);
export default router;
