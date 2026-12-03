import mongoose from 'mongoose';

export const GOAL_TYPES = ['Individual', 'Shared'];
export const GOAL_STATUSES = ['Active', 'Paused', 'Completed'];

const goalSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Goal title is required'],
      trim: true,
      maxlength: [160, 'Goal title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    type: {
      type: String,
      enum: GOAL_TYPES,
      default: 'Shared',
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
    targetDate: {
      type: Date,
      default: null,
    },
    progress: {
      type: Number,
      min: [0, 'Progress cannot be less than 0'],
      max: [100, 'Progress cannot exceed 100'],
      default: 0,
    },
    status: {
      type: String,
      enum: GOAL_STATUSES,
      default: 'Active',
      index: true,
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

goalSchema.index({ workspaceId: 1, status: 1, targetDate: 1 });

const Goal = mongoose.model('Goal', goalSchema);

export default Goal;
