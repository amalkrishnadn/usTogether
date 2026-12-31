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
// Shared schemas keep their original model/collection names and index shapes.
// Individual records live in distinct collections, scoped to both workspace and owner.
const scopedFields = personal => personal
  ? { ...commonFields, ownerId: { ...idField('User'), immutable: true } }
  : commonFields;
const scopedIndex = personal => personal ? { workspaceId: 1, ownerId: 1 } : { workspaceId: 1 };
function expenseSchema(personal = false) {
  const schema = new mongoose.Schema({
    ...scopedFields(personal),
    title: { type: String, required: true, trim: true, maxlength: 120 },
    amountPaise: amountField(1),
    category: { type: String, enum: FINANCE_CATEGORIES, required: true },
    dateKey: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    paidBy: idField('User'),
  }, { timestamps: true });
  schema.index({ ...scopedIndex(personal), dateKey: -1, createdAt: -1 });
  return schema;
}
function budgetSchema(personal = false) {
  const schema = new mongoose.Schema({
    ...scopedFields(personal),
    month: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
    amountPaise: amountField(1),
  }, { timestamps: true });
  schema.index({ ...scopedIndex(personal), month: 1 }, { unique: true });
  return schema;
}
function savingsSchema(personal = false) {
  const schema = new mongoose.Schema({
    ...scopedFields(personal),
    title: { type: String, required: true, trim: true, maxlength: 120 },
    targetPaise: amountField(1),
    savedPaise: { ...amountField(0), default: 0 },
    targetDate: { type: String, default: null, match: /^\d{4}-\d{2}-\d{2}$/ },
  }, { timestamps: true });
  schema.index({ ...scopedIndex(personal), createdAt: -1 });
  return schema;
}
export const FinanceExpense = mongoose.model('FinanceExpense', expenseSchema());
export const FinanceBudget = mongoose.model('FinanceBudget', budgetSchema());
export const FinanceSavingsGoal = mongoose.model('FinanceSavingsGoal', savingsSchema());
export const PersonalFinanceExpense = mongoose.model('PersonalFinanceExpense', expenseSchema(true));
export const PersonalFinanceBudget = mongoose.model('PersonalFinanceBudget', budgetSchema(true));
export const PersonalFinanceSavingsGoal = mongoose.model('PersonalFinanceSavingsGoal', savingsSchema(true));
