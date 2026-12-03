import mongoose from 'mongoose';

export const BUCKET_CATEGORIES = [
  'Place',
  'Activity',
  'Experience',
  'Milestone',
  'Other',
];

const bucketItemSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    category: {
      type: String,
      enum: BUCKET_CATEGORIES,
      default: 'Experience',
    },
    location: {
      type: String,
      default: '',
      trim: true,
      maxlength: [200, 'Location cannot exceed 200 characters'],
    },
    completed: {
      type: Boolean,
      default: false,
      index: true,
    },
    completedAt: {
      type: Date,
      default: null,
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

bucketItemSchema.index({ workspaceId: 1, completed: 1, createdAt: -1 });

const BucketItem = mongoose.model('BucketItem', bucketItemSchema);

export default BucketItem;
