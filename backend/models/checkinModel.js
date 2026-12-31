import mongoose from 'mongoose';
import { MOODS, validDateKey } from '../utils/togetherValidation.js';

const checkinSchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  dateKey: { type: String, required: true, validate: validDateKey },
  mood: { type: String, required: true, enum: MOODS },
  note: { type: String, default: '', trim: true, maxlength: 280 },
}, { timestamps: true });

checkinSchema.index({ workspaceId: 1, author: 1, dateKey: 1 }, { unique: true });
checkinSchema.index({ workspaceId: 1, dateKey: -1, createdAt: -1 });

export default mongoose.model('Checkin', checkinSchema);
