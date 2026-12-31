import mongoose from 'mongoose';

const activitySchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      required: true,
      enum: [
        'created',
        'updated',
        'completed',
        'reopened',
        'deleted',
        'checked_in',
        'joined',
      ],
    },
    entityType: {
      type: String,
      required: true,
      enum: [
        'task',
        'event',
        'goal',
        'habit',
        'workspace',
        'note',
        'bucket',
        'wishlist',
        'checkin',
        'memory',
        'finance',
        'shopping',
      ],
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    entityTitle: {
      type: String,
      default: '',
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

activitySchema.index({ workspaceId: 1, createdAt: -1 });

const Activity = mongoose.model('Activity', activitySchema);

export default Activity;
