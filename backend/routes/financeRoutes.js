import express from 'express';
import { protect } from '../middleware/jwtMiddleware.js';
import { requireWorkspace } from '../middleware/workspaceMiddleware.js';
import {
  getFinance, createExpense, updateExpense, deleteExpense, setBudget, deleteBudget,
  createSavingsGoal, updateSavingsGoal, contributeSavings, deleteSavingsGoal,
} from '../controllers/financeController.js';

const router = express.Router();
router.use(protect, requireWorkspace);
// GET may explicitly select either current member's personal tracker. All
// writes derive the owner from authenticated identity, never from client data.
const validId = id => typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id);
const personal = express.Router();
personal.use((req, res, next) => {
  const currentId = String(req.user._id);
  const requested = req.query.ownerId;
  const suppliedOwner = req.body?.ownerId;
  const suppliedWorkspaces = [req.query.workspaceId, req.body?.workspaceId].filter(value => value !== undefined);
  const invalid = value => value !== undefined && !validId(value);
  if (invalid(requested) || invalid(suppliedOwner) || suppliedWorkspaces.some(invalid)) {
    return res.status(400).json({ success: false, message: 'Invalid tracker identifier.' });
  }
  if (suppliedWorkspaces.some(id => String(req.workspaceId) !== id.toLowerCase())) {
    return res.status(403).json({ success: false, message: 'This tracker is outside your workspace.' });
  }
  const reading = req.method === 'GET' || req.method === 'HEAD';
  if (!reading && [requested, suppliedOwner].some(id => id !== undefined && id.toLowerCase() !== currentId)) {
    return res.status(403).json({ success: false, message: 'A personal tracker can only be edited by its owner.' });
  }
  const ownerKey = reading ? (requested?.toLowerCase() || currentId) : currentId;
  const owner = req.workspace.members.find(id => String(id) === ownerKey);
  if (!owner) return res.status(403).json({ success: false, message: 'This tracker is outside your workspace.' });
  req.financeKind = 'personal';
  req.financeOwnerId = owner;
  next();
});
personal.get('/', getFinance);
personal.post('/expenses', createExpense);
personal.put('/expenses/:id', updateExpense);
personal.delete('/expenses/:id', deleteExpense);
personal.put('/budgets/:month', setBudget);
personal.delete('/budgets/:month', deleteBudget);
personal.post('/goals', createSavingsGoal);
personal.put('/goals/:id', updateSavingsGoal);
personal.post('/goals/:id/contributions', contributeSavings);
personal.delete('/goals/:id', deleteSavingsGoal);
router.use('/personal', personal);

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
