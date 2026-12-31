import mongoose from 'mongoose';

export const FINANCE_CATEGORIES = ['Food & groceries', 'Transport', 'Home & bills', 'Dates & dining', 'Health', 'Travel', 'Shopping', 'Other'];
export const MAX_AMOUNT_PAISE = 10000000000;
const idField = (ref) => ({ type: mongoose.Schema.Types.ObjectId, ref, required: true });
const amountField = (minimum = 0) => ({
  type: Number,
  required: true,
  min: minimum,
  max: MAX_AMOUNT_PAISE,
  validate: { validator: Number.isSafeInteger, message: 'Amount must be expressed in whole paise.' },
});
const commonFields = {
  workspaceId: idField('Workspace'),
  createdBy: idField('User'),
  updatedBy: idField('User'),
};
const expenses = new mongoose.Schema({
  ...commonFields,
  title: { type: String, required: true, trim: true, maxlength: 120 },
  amountPaise: amountField(1),
  category: { type: String, enum: FINANCE_CATEGORIES, required: true },
  dateKey: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  paidBy: idField('User'),
}, { timestamps: true });
expenses.index({ workspaceId: 1, dateKey: -1, createdAt: -1 });

const budgets = new mongoose.Schema({
  ...commonFields,
  month: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
  amountPaise: amountField(1),
}, { timestamps: true });
budgets.index({ workspaceId: 1, month: 1 }, { unique: true });

const goals = new mongoose.Schema({
  ...commonFields,
  title: { type: String, required: true, trim: true, maxlength: 120 },
  targetPaise: amountField(1),
  savedPaise: { ...amountField(0), default: 0 },
  targetDate: { type: String, default: null, match: /^\d{4}-\d{2}-\d{2}$/ },
}, { timestamps: true });
goals.index({ workspaceId: 1, createdAt: -1 });

export const FinanceExpense = mongoose.model('FinanceExpense', expenses);
export const FinanceBudget = mongoose.model('FinanceBudget', budgets);
export const FinanceSavingsGoal = mongoose.model('FinanceSavingsGoal', goals);
