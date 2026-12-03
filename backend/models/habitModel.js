import mongoose from 'mongoose';

export const HABIT_FREQUENCIES = ['Daily', 'Weekly'];

const habitSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Habit title is required'],
      trim: true,
      maxlength: [140, 'Habit title cannot exceed 140 characters'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    frequency: {
      type: String,
      enum: HABIT_FREQUENCIES,
      default: 'Daily',
    },
    targetDaysPerWeek: {
      type: Number,
      min: 1,
      max: 7,
      default: 3,
    },
    assignedTo: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
      ],
      default: [],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

habitSchema.index({ workspaceId: 1, createdAt: -1 });

const Habit = mongoose.model('Habit', habitSchema);

export default Habit;
