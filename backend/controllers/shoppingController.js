import mongoose from 'mongoose';
import ShoppingItem, { SHOPPING_CATEGORIES } from '../models/shoppingItemModel.js';
import { emitWorkspaceEvent } from '../utils/workspaceHelpers.js';
import { createActivity } from '../utils/createActivity.js';

const reportError = (res, status, message) => res.status(status).json({ success: false, message });
const duplicate = (res) => reportError(res, 409, 'This item is already on your shared shopping list. Edit its quantity instead.');
const missing = (res) => reportError(res, 404, 'Shopping item not found in your workspace.');
const normalize = (text) => text.normalize('NFKC').replace(/\s+/gu, ' ').trim();
const titleKey = (title) => normalize(title).toLowerCase();
const idValid = (id) => typeof id === 'string' && /^[a-f\d]{24}$/i.test(id) && mongoose.Types.ObjectId.isValid(id);

export function parseShoppingPatch(input, creating = false) {
  const body = input;
  if (!body || Array.isArray(body) || typeof body !== 'object') throw new Error('Expected an item object.');
  const allowed = creating ? ['title', 'quantity', 'category'] : ['title', 'quantity', 'category', 'checked'];
  if (Object.keys(body).some((key) => !allowed.includes(key))) throw new Error('Unknown shopping item field.');
  if (!creating && Object.keys(body).length === 0) throw new Error('Provide at least one shopping item field.');
  const changes = {};
  if (creating || body.title !== undefined) {
    if (typeof body.title !== 'string') throw new Error('Item name is required.');
    const title = normalize(body.title);
    if (!title || title.length > 120) throw new Error('Use an item name from 1 to 120 characters.');
    changes.title = title;
    changes.titleKey = titleKey(title);
  }
  if (creating || body.quantity !== undefined) {
    const quantity = body.quantity === undefined ? '1' : body.quantity;
    if (typeof quantity !== 'string' || !quantity.trim() || quantity.trim().length > 40) throw new Error('Use a quantity from 1 to 40 characters.');
    changes.quantity = quantity.trim();
  }
  if (creating || body.category !== undefined) {
    const category = body.category === undefined ? 'Groceries' : body.category;
    if (!SHOPPING_CATEGORIES.includes(category)) throw new Error('Select a valid category.');
    changes.category = category;
  }
  if (!creating && body.checked !== undefined) {
    if (typeof body.checked !== 'boolean') throw new Error('Checked must be true or false.');
    changes.checked = body.checked;
  }
  return changes;
}

function publicItem(item) {
  const data = item.toObject ? item.toObject() : { ...item };
  delete data.titleKey;
  delete data.__v;
  return data;
}

async function notify(req, item, action) {
  const messages = {
    created: 'added an item to the shared shopping list.',
    updated: 'edited a shopping item.',
    completed: 'checked off a shopping item.',
    reopened: 'marked a shopping item as needed.',
    deleted: 'removed a shopping item.',
  };
  await createActivity({
    workspaceId: req.workspaceId,
    members: req.workspace.members,
    actor: req.user._id,
    action,
    entityType: 'shopping',
    entityId: item._id,
    message: `${req.user.name.split(' ')[0]} ${messages[action]}`,
  });
}

export async function getShoppingItems(req, res, next) {
  try {
    const items = await ShoppingItem.find({ workspaceId: req.workspaceId })
      .sort({ checked: 1, createdAt: -1 }).lean();
    return res.json({ success: true, items: items.map(publicItem) });
  } catch (error) { next(error); }
}

export async function createShoppingItem(req, res, next) {
  let changes;
  try { changes = parseShoppingPatch(req.body, true); }
  catch (error) { return reportError(res, 400, error.message); }
  try {
    // Wait for the unique index, including on the very first request after deployment.
    await ShoppingItem.init();
    const saved = await ShoppingItem.create({ workspaceId: req.workspaceId, createdBy: req.user._id, ...changes });
    const item = publicItem(saved);
    emitWorkspaceEvent(req.workspaceId, 'shopping:changed', { action: 'upsert', item });
    await notify(req, item, 'created');
    return res.status(201).json({ success: true, item });
  } catch (error) {
    if (error.code === 11000) return duplicate(res);
    next(error);
  }
}

export async function updateShoppingItem(req, res, next) {
  const id = req.params.id;
  if (!idValid(id)) return reportError(res, 400, 'Invalid shopping item identifier.');
  let changes;
  try { changes = parseShoppingPatch(req.body); }
  catch (error) { return reportError(res, 400, error.message); }
  try {
    // Retry only a conflicting revision, preserving fields not changed by this request.
    // The revision also orders realtime changes when two writes share a timestamp.
    const scope = { _id: id, workspaceId: req.workspaceId };
    for (let attempt = 0; attempt < 5; attempt++) {
      const current = await ShoppingItem.findOne(scope).select('+titleKey').lean();
      if (!current) return missing(res);
      const patch = Object.fromEntries(Object.entries(changes).filter(([key, value]) => current[key] !== value));
      const fields = Object.keys(patch);
      if (fields.length === 0) return res.json({ success: true, item: publicItem(current) });
      const action = 'checked' in patch ? (patch.checked ? 'completed' : 'reopened') : 'updated';
      if ('checked' in patch) {
        patch.checkedAt = patch.checked ? new Date() : null;
        patch.checkedBy = patch.checked ? req.user._id : null;
      }
      const saved = await ShoppingItem.findOneAndUpdate({ ...scope, revision: current.revision }, {
        $set: patch, $inc: { revision: 1 },
      }, { returnDocument: 'after', runValidators: true }).lean();
      if (!saved) continue;
      const item = publicItem(saved);
      emitWorkspaceEvent(req.workspaceId, 'shopping:changed', { action: 'upsert', item });
      await notify(req, item, action);
      return res.json({ success: true, item });
    }
    return reportError(res, 409, 'This item changed while you were editing it. Please try again.');
  } catch (error) {
    if (error.code === 11000) return duplicate(res);
    next(error);
  }
}

export async function deleteShoppingItem(req, res, next) {
  if (!idValid(req.params.id)) return reportError(res, 400, 'Invalid shopping item identifier.');
  try {
    const saved = await ShoppingItem.findOneAndDelete({ _id: req.params.id, workspaceId: req.workspaceId }).lean();
    if (!saved) return missing(res);
    emitWorkspaceEvent(req.workspaceId, 'shopping:changed', { action: 'delete', item: { _id: saved._id } });
    await notify(req, saved, 'deleted');
    return res.json({ success: true, itemId: saved._id });
  } catch (error) { next(error); }
}
