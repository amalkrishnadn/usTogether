import express from 'express';
import { protect } from '../middleware/jwtMiddleware.js';
import { requireWorkspace } from '../middleware/workspaceMiddleware.js';
import {
  getFinance, createExpense, updateExpense, deleteExpense, setBudget, deleteBudget,
  createSavingsGoal, updateSavingsGoal, contributeSavings, deleteSavingsGoal,
} from '../controllers/financeController.js';

const router = express.Router();
router.use(protect, requireWorkspace);
router.get('/', getFinance);
router.post('/expenses', createExpense);
router.put('/expenses/:id', updateExpense);
router.delete('/expenses/:id', deleteExpense);
router.put('/budgets/:month', setBudget);
router.delete('/budgets/:month', deleteBudget);
router.post('/goals', createSavingsGoal);
router.put('/goals/:id', updateSavingsGoal);
router.post('/goals/:id/contributions', contributeSavings);
router.delete('/goals/:id', deleteSavingsGoal);

export default router;
