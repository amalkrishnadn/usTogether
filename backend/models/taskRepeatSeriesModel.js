import mongoose from 'mongoose';
import { TASK_PRIORITIES, TASK_CATEGORIES } from './taskModel.js';

export const REPEAT_FREQUENCIES = ['daily', 'weekly', 'monthly'];

const taskSnapshotSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  assignedTo: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  priority: { type: String, enum: TASK_PRIORITIES, required: true },
  category: { type: String, enum: TASK_CATEGORIES, required: true },
}, { _id: false });
const pendingOccurrenceSchema = new mongoose.Schema({
  dueDate: { type: Date, required: true },
  template: { type: taskSnapshotSchema, required: true },
}, { _id: false });

const repeatSeriesSchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  frequency: { type: String, enum: REPEAT_FREQUENCIES, required: true },
  active: { type: Boolean, default: true, required: true },
  revision: { type: Number, default: 0, required: true },
  // Cursor is durable and independent of task documents, which expire after completion.
  nextDueDate: { type: Date, required: true },
  anchorDay: { type: Number, min: 1, max: 31, required: true },
  // The cursor advance and durable occurrence claim are a single atomic write.
  pendingOccurrence: { type: pendingOccurrenceSchema, default: undefined },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, default: '', maxlength: 2000 },
  assignedTo: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  priority: { type: String, enum: TASK_PRIORITIES, required: true },
  category: { type: String, enum: TASK_CATEGORIES, required: true },
}, { timestamps: true });

repeatSeriesSchema.index({ workspaceId: 1, active: 1, nextDueDate: 1 });
const TaskRepeatSeries = mongoose.model('TaskRepeatSeries', repeatSeriesSchema);
export default TaskRepeatSeries;
