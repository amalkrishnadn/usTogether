import mongoose from 'mongoose';
import Checkin from '../models/checkinModel.js';
import Memory from '../models/memoryModel.js';
import { validCheckin, validDateKey, validMemory, parsePage } from '../utils/togetherValidation.js';
import { emitWorkspaceEvent } from '../utils/workspaceHelpers.js';
import { createActivity } from '../utils/createActivity.js';

const PAGE_SIZE = 30;
const memberFields = 'name avatar';
const bad = (res, message) => res.status(400).json({ success: false, message });
const missing = (res, message) => res.status(404).json({ success: false, message });
const validId = (id) => typeof id === 'string' && mongoose.isObjectIdOrHexString(id);
const actor = (req) => req.user.name.split(' ')[0];
const checkinScope = (req) => ({ workspaceId: req.workspaceId, author: { $in: req.workspace.members } });

const logChange = async (req, entityType, action, entityId, message) => {
  // Private details (mood, check-in note, memory title/content) stay out of activity/push messages.
  emitWorkspaceEvent(req.workspaceId, 'together:changed', { entityType, action, entityId });
  await createActivity({
    workspaceId: req.workspaceId,
    members: req.workspace.members,
    actor: req.user._id,
    action, entityType, entityId,
    entityTitle: entityType === 'checkin' ? 'Daily check-in' : 'Memory',
    message,
  });
};

export const getCheckins = async (req, res, next) => {
  try {
    const page = parsePage(req.query.page);
    const dateKey = req.query.dateKey;
    if (!page || !validDateKey(dateKey)) return bad(res, 'Choose a valid date and page.');
    const scope = checkinScope(req);
    const [selected, history, total] = await Promise.all([
      Checkin.find({ ...scope, dateKey }).populate('author', memberFields).sort({ createdAt: 1 }).lean(),
      Checkin.find({ ...scope, dateKey: { $lt: dateKey } }).populate('author', memberFields)
        .sort({ dateKey: -1, createdAt: -1, _id: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(),
      Checkin.countDocuments({ ...scope, dateKey: { $lt: dateKey } }),
    ]);
    return res.json({ success: true, selected, history, page, total, pageSize: PAGE_SIZE });
  } catch (error) { next(error); }
};

export const saveCheckin = async (req, res, next) => {
  try {
    const dateKey = req.params.dateKey;
    // The client uses its local date. UTC+14 can be one calendar day ahead of UTC.
    const latest = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    if (!validDateKey(dateKey) || dateKey > latest || !validCheckin(req.body)) {
      return bad(res, 'Choose a valid date, a mood, and an optional note of up to 280 characters.');
    }
    const scope = { workspaceId: req.workspaceId, author: req.user._id, dateKey };
    const change = { mood: req.body.mood, note: (req.body.note || '').trim() };
    // A unique scoped key plus atomic upsert guarantees one entry per member and date.
    // Retry the concurrent-insert loser as an update; never overwrite anyone else's entry.
    let result;
    let created = false;
    try {
      result = await Checkin.findOneAndUpdate(scope, { $set: change }, {
        returnDocument: 'after', upsert: true, runValidators: true, includeResultMetadata: true,
      });
      created = !result.lastErrorObject.updatedExisting;
      result = result.value;
    } catch (err) {
      if (err.code !== 11000) throw err;
      result = await Checkin.findOneAndUpdate(scope, { $set: change }, { returnDocument: 'after', runValidators: true });
      if (!result) throw err;
    }
    await result.populate('author', memberFields);
    await logChange(req, 'checkin', created ? 'created' : 'updated', result._id,
      created ? `${actor(req)} shared a daily check-in.` : `${actor(req)} updated a daily check-in.`);
    return res.status(created ? 201 : 200).json({ success: true, checkin: result });
  } catch (error) { next(error); }
};

export const deleteCheckin = async (req, res, next) => {
  try {
    if (!validDateKey(req.params.dateKey)) return bad(res, 'Choose a valid date.');
    const checkin = await Checkin.findOneAndDelete({ workspaceId: req.workspaceId, author: req.user._id, dateKey: req.params.dateKey });
    if (!checkin) return missing(res, 'Your check-in was not found.');
    await logChange(req, 'checkin', 'deleted', checkin._id, `${actor(req)} removed their daily check-in.`);
    return res.json({ success: true, checkinId: checkin._id });
  } catch (error) { next(error); }
};

export const getMemories = async (req, res, next) => {
  try {
    const page = parsePage(req.query.page);
    if (!page) return bad(res, 'Choose a valid page.');
    const scope = { workspaceId: req.workspaceId };
    const [memories, total] = await Promise.all([
      Memory.find(scope).populate('createdBy updatedBy', memberFields)
        .sort({ dateKey: -1, createdAt: -1, _id: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(),
      Memory.countDocuments(scope),
    ]);
    return res.json({ success: true, memories, total, pageSize: PAGE_SIZE, page });
  } catch (error) { next(error); }
};

const memoryFields = (body) => ({
  title: body.title.trim(), dateKey: body.dateKey, category: body.category,
  note: (body.note || '').trim(),
});

export const createMemory = async (req, res, next) => {
  try {
    if (!validMemory(req.body)) return bad(res, 'Add a title (up to 100 characters), date, category, and optional note (up to 1,500 characters).');
    const memory = await Memory.create({ ...memoryFields(req.body), workspaceId: req.workspaceId, createdBy: req.user._id, updatedBy: req.user._id });
    await memory.populate('createdBy updatedBy', memberFields);
    await logChange(req, 'memory', 'created', memory._id, `${actor(req)} added a memory to your timeline.`);
    return res.status(201).json({ success: true, memory });
  } catch (error) { next(error); }
};

export const updateMemory = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return bad(res, 'Invalid memory identifier.');
    if (!validMemory(req.body)) return bad(res, 'Add a title (up to 100 characters), date, category, and optional note (up to 1,500 characters).');
    const memory = await Memory.findOneAndUpdate({ workspaceId: req.workspaceId, _id: req.params.id }, {
      $set: { ...memoryFields(req.body), updatedBy: req.user._id },
    }, { returnDocument: 'after', runValidators: true }).populate('createdBy updatedBy', memberFields);
    if (!memory) return missing(res, 'Memory not found in your workspace.');
    await logChange(req, 'memory', 'updated', memory._id, `${actor(req)} updated a memory in your timeline.`);
    return res.json({ success: true, memory });
  } catch (error) { next(error); }
};

export const deleteMemory = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return bad(res, 'Invalid memory identifier.');
    const memory = await Memory.findOneAndDelete({ workspaceId: req.workspaceId, _id: req.params.id });
    if (!memory) return missing(res, 'Memory not found in your workspace.');
    await logChange(req, 'memory', 'deleted', memory._id, `${actor(req)} removed a memory from your timeline.`);
    return res.json({ success: true, memoryId: memory._id });
  } catch (error) { next(error); }
};
