import mongoose from 'mongoose';
import { MEMORY_CATEGORIES, validDateKey } from '../utils/togetherValidation.js';

const memorySchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  title: { type: String, required: true, trim: true, maxlength: 100 },
  dateKey: { type: String, required: true, validate: validDateKey },
  category: { type: String, required: true, enum: MEMORY_CATEGORIES },
  note: { type: String, default: '', trim: true, maxlength: 1500 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

memorySchema.index({ workspaceId: 1, dateKey: -1, createdAt: -1 });
export default mongoose.model('Memory', memorySchema);
