import mongoose from 'mongoose';

export const TASK_PRIORITIES = ['Low', 'Medium', 'High'];
export const TASK_STATUSES = ['Pending', 'In Progress', 'Completed'];
export const TASK_CATEGORIES = [
  'Personal',
  'Work',
  'Study',
  'Fitness',
  'Relationship',
  'Other',
];

const taskSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      minlength: [1, 'Task title cannot be empty'],
      maxlength: [160, 'Task title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedTo: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
      ],
      default: [],
      index: true,
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      default: 'Medium',
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: 'Pending',
      index: true,
    },
    category: {
      type: String,
      enum: TASK_CATEGORIES,
      default: 'Personal',
    },
    dueDate: {
      type: Date,
      default: null,
      index: true,
    },
    repeatSeriesId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TaskRepeatSeries',
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    completedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

taskSchema.index({ workspaceId: 1, status: 1, dueDate: 1 });
// Automatically remove completed tasks 7 days after completion
taskSchema.index(
  { completedAt: 1 },
  {
    expireAfterSeconds: 7 * 24 * 60 * 60,
    partialFilterExpression: {
      status: 'Completed',
      completedAt: { $type: 'date' },
    },
  }
);

const Task = mongoose.model('Task', taskSchema);

export default Task;
