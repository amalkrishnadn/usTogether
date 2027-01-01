import { FinanceBudget, FinanceExpense, FinanceSavingsGoal, PersonalFinanceBudget, PersonalFinanceExpense, PersonalFinanceSavingsGoal, FINANCE_CATEGORIES, MAX_AMOUNT_PAISE } from '../models/financeModels.js';
import { createActivity } from '../utils/createActivity.js';
import { emitWorkspaceEvent } from '../utils/workspaceHelpers.js';

const badRequest = (res, message) => res.status(400).json({ success: false, message });
const missing = (res) => res.status(404).json({ success: false, message: 'Record not found in your workspace.' });
const isId = (value) => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value);
export const validMonth = (value) => typeof value === 'string' && /^(?:19|20)\d{2}-(?:0[1-9]|1[0-2])$/.test(value);
export const validDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !validMonth(value.slice(0, 7))) return false;
  const date = new Date(value + 'T00:00:00.000Z');
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
};
const isAmount = (value, allowZero = false) => Number.isSafeInteger(value) && value >= (allowZero ? 0 : 1) && value <= MAX_AMOUNT_PAISE;
const validTitle = (value) => typeof value === 'string' && value.trim().length >= 1 && value.trim().length <= 120;
const isPersonal = req => req.financeKind === 'personal';
const scopeFor = req => isPersonal(req)
  ? { workspaceId: req.workspaceId, ownerId: req.financeOwnerId }
  : { workspaceId: req.workspaceId };
const modelsFor = req => isPersonal(req)
  ? { Expense: PersonalFinanceExpense, Budget: PersonalFinanceBudget, SavingsGoal: PersonalFinanceSavingsGoal }
  : { Expense: FinanceExpense, Budget: FinanceBudget, SavingsGoal: FinanceSavingsGoal };
const fields = { _id: 1, title: 1, amountPaise: 1, category: 1, dateKey: 1, paidBy: 1, targetPaise: 1, savedPaise: 1, targetDate: 1, month: 1, createdAt: 1, updatedAt: 1 };

const recordChange = async (req, action, id) => {
  if (isPersonal(req)) {
    // Both current members can view personal ledgers; invalidate the view without
    // broadcasting record contents or creating partner activity/bell/push notifications.
    emitWorkspaceEvent(req.workspaceId, 'finance:personal:changed', { ownerId: String(req.financeOwnerId) });
    return;
  }
  // Do not expose amounts or descriptions in the generic activity log or notification.
  emitWorkspaceEvent(req.workspaceId, 'finance:changed', { action });
  await createActivity({
    workspaceId: req.workspaceId, actor: req.user._id, members: req.workspace.members,
    action, entityType: 'finance', entityId: id,
    entityTitle: 'Shared finances',
    message: 'Shared finances were updated.',
  });
};

const expensePayload = (req) => {
  const { title, amountPaise, category, dateKey, paidBy } = req.body ?? {};
  if (!validTitle(title)) return { error: 'Enter an expense name (up to 120 characters).' };
  if (!isAmount(amountPaise)) return { error: 'Enter an amount from ₹0.01 to ₹10,00,00,000.' };
  if (!FINANCE_CATEGORIES.includes(category)) return { error: 'Select a valid expense category.' };
  if (!validDate(dateKey)) return { error: 'Enter a valid date.' };
  if (isPersonal(req)) {
    if (paidBy !== undefined && paidBy !== String(req.user._id)) return { error: 'Personal expenses can only be recorded for yourself.' };
    return { title: title.trim(), amountPaise, category, dateKey, paidBy: req.user._id };
  }
  if (!isId(paidBy) || !req.workspace.members.some(id => String(id) === paidBy)) return { error: 'Select a workspace member who paid.' };
  return { title: title.trim(), amountPaise, category, dateKey, paidBy };
};

const goalPayload = (req, previous) => {
  const { title, targetPaise, targetDate = null } = req.body ?? {};
  if (!validTitle(title)) return { error: 'Enter a goal name (up to 120 characters).' };
  if (!isAmount(targetPaise)) return { error: 'Enter a positive savings target.' };
  if (targetDate !== null && targetDate !== '' && !validDate(targetDate)) return { error: 'Enter a valid target date.' };
  if (previous === undefined && !isAmount(req.body?.savedPaise ?? 0, true)) return { error: 'Enter a valid starting amount.' };
  return { title: title.trim(), targetPaise, targetDate: targetDate || null };
};

export async function getFinance(req, res, next) {
  try {
    const month = req.query.month ?? new Date().toISOString().slice(0, 7);
    if (!validMonth(month)) return badRequest(res, 'Choose a valid month (YYYY-MM).');
    const pageValue = req.query.page ?? '1';
    if (typeof pageValue !== 'string' || !/^[1-9]\d{0,4}$/.test(pageValue)) return badRequest(res, 'Choose a valid expense page.');
    const page = Number(pageValue);
    const pageSize = 100;
    const scope = scopeFor(req);
    const filter = { ...scope, dateKey: { $gte: month + '-01', $lte: month + '-31' } };
    const [budget, expenses, goals, grouped] = await Promise.all([
      modelsFor(req).Budget.findOne({ ...scope, month }).select('month amountPaise').lean(),
      modelsFor(req).Expense.find(filter).select(fields).sort({ dateKey: -1, createdAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
      modelsFor(req).SavingsGoal.find(scope).select(fields).sort({ createdAt: -1 }).lean(),
      modelsFor(req).Expense.aggregate([
        { $match: filter },
        { $group: { _id: '$category', totalPaise: { $sum: '$amountPaise' }, count: { $sum: 1 } } },
        { $sort: { totalPaise: -1 } },
      ]),
    ]);
    return res.json({
      success: true, month, page, pageSize, currency: 'INR', budget, expenses, goals,
      ...(isPersonal(req) ? { ownerId: String(req.financeOwnerId), canEdit: String(req.financeOwnerId) === String(req.user._id) } : {}),
      spentPaise: grouped.reduce((sum, item) => sum + item.totalPaise, 0),
      expenseCount: grouped.reduce((sum, item) => sum + item.count, 0),
      categories: grouped.map(item => ({ category: item._id, totalPaise: item.totalPaise, count: item.count })),
    });
  } catch (err) { next(err); }
}

export async function createExpense(req, res, next) {
  try {
    const data = expensePayload(req);
    if (data.error) return badRequest(res, data.error);
    const expense = await modelsFor(req).Expense.create({ ...data, ...scopeFor(req), createdBy: req.user._id, updatedBy: req.user._id });
    await recordChange(req, 'created', expense._id);
    return res.status(201).json({ success: true, expense });
  } catch (err) { next(err); }
}

export async function updateExpense(req, res, next) {
  try {
    if (!isId(req.params.id)) return badRequest(res, 'Invalid record identifier.');
    const data = expensePayload(req);
    if (data.error) return badRequest(res, data.error);
    const expense = await modelsFor(req).Expense.findOneAndUpdate(
      { _id: req.params.id, ...scopeFor(req) },
      { $set: { ...data, updatedBy: req.user._id } }, { returnDocument: 'after', runValidators: true },
    );
    if (!expense) return missing(res);
    await recordChange(req, 'updated', expense._id);
    return res.json({ success: true, expense });
  } catch (err) { next(err); }
}

export async function deleteExpense(req, res, next) {
  try {
    if (!isId(req.params.id)) return badRequest(res, 'Invalid record identifier.');
    const expense = await modelsFor(req).Expense.findOneAndDelete({ _id: req.params.id, ...scopeFor(req) });
    if (!expense) return missing(res);
    await recordChange(req, 'deleted', expense._id);
    return res.json({ success: true, id: expense._id });
  } catch (err) { next(err); }
}

export async function setBudget(req, res, next) {
  try {
    const { amountPaise } = req.body ?? {};
    const month = req.params.month;
    if (!validMonth(month) || !isAmount(amountPaise)) return badRequest(res, 'Choose a valid month and positive budget amount.');
    const scope = { ...scopeFor(req), month };
    const update = { $set: { amountPaise, updatedBy: req.user._id }, $setOnInsert: { ...scopeFor(req), createdBy: req.user._id } };
    let budget;
    try {
      budget = await modelsFor(req).Budget.findOneAndUpdate(scope, update, { upsert: true, returnDocument: 'after', runValidators: true });
    } catch (err) {
      if (err.code !== 11000) throw err;
      budget = await modelsFor(req).Budget.findOneAndUpdate(scope, update, { returnDocument: 'after', runValidators: true });
      if (!budget) throw err;
    }
    await recordChange(req, 'updated', budget._id);
    return res.json({ success: true, budget });
  } catch (err) { next(err); }
}
export async function deleteBudget(req, res, next) {
  try {
    if (!validMonth(req.params.month)) return badRequest(res, 'Choose a valid month.');
    const budget = await modelsFor(req).Budget.findOneAndDelete({ ...scopeFor(req), month: req.params.month });
    if (!budget) return missing(res);
    await recordChange(req, 'deleted', budget._id);
    return res.json({ success: true });
  } catch (err) { next(err); }
}

export async function createSavingsGoal(req, res, next) {
  try {
    const data = goalPayload(req);
    if (data.error) return badRequest(res, data.error);
    const goal = await modelsFor(req).SavingsGoal.create({
      ...data, savedPaise: req.body?.savedPaise ?? 0,
      ...scopeFor(req), createdBy: req.user._id, updatedBy: req.user._id,
    });
    await recordChange(req, 'created', goal._id);
    return res.status(201).json({ success: true, goal });
  } catch (err) { next(err); }
}
export async function updateSavingsGoal(req, res, next) {
  try {
    if (!isId(req.params.id)) return badRequest(res, 'Invalid record identifier.');
    const data = goalPayload(req, true);
    if (data.error) return badRequest(res, data.error);
    const goal = await modelsFor(req).SavingsGoal.findOneAndUpdate(
      { _id: req.params.id, ...scopeFor(req) },
      { $set: { ...data, updatedBy: req.user._id } }, { returnDocument: 'after', runValidators: true },
    );
    if (!goal) return missing(res);
    await recordChange(req, 'updated', goal._id);
    return res.json({ success: true, goal });
  } catch (err) { next(err); }
}
export async function contributeSavings(req, res, next) {
  try {
    if (!isId(req.params.id)) return badRequest(res, 'Invalid record identifier.');
    const { amountPaise, direction } = req.body ?? {};
    if (!isAmount(amountPaise) || !['add', 'remove'].includes(direction)) return badRequest(res, 'Enter a valid savings amount and direction.');
    const delta = direction === 'add' ? amountPaise : -amountPaise;
    const scope = { _id: req.params.id, ...scopeFor(req) };
    // The amount guard is on the atomic update, so concurrent additions/removals cannot underflow/overflow.
    const goal = await modelsFor(req).SavingsGoal.findOneAndUpdate(
      { ...scope, savedPaise: direction === 'add' ? { $lte: MAX_AMOUNT_PAISE - amountPaise } : { $gte: amountPaise } },
      { $inc: { savedPaise: delta }, $set: { updatedBy: req.user._id } }, { returnDocument: 'after' },
    );
    if (!goal) {
      if (!await modelsFor(req).SavingsGoal.exists(scope)) return missing(res);
      return badRequest(res, direction === 'remove' ? 'Cannot remove more than saved so far.' : 'Savings limit exceeded.');
    }
    await recordChange(req, 'updated', goal._id);
    return res.json({ success: true, goal });
  } catch (err) { next(err); }
}
export async function deleteSavingsGoal(req, res, next) {
  try {
    if (!isId(req.params.id)) return badRequest(res, 'Invalid record identifier.');
    const goal = await modelsFor(req).SavingsGoal.findOneAndDelete({ _id: req.params.id, ...scopeFor(req) });
    if (!goal) return missing(res);
    await recordChange(req, 'deleted', goal._id);
    return res.json({ success: true, id: goal._id });
  } catch (err) { next(err); }
}
