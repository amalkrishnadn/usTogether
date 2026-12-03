import mongoose from 'mongoose';

export const WISHLIST_KINDS = ['Buy', 'Experience'];

const wishlistItemSchema = new mongoose.Schema(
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
    link: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Link cannot exceed 500 characters'],
    },
    kind: {
      type: String,
      enum: WISHLIST_KINDS,
      default: 'Buy',
    },
    estimatedPrice: {
      type: String,
      default: '',
      trim: true,
      maxlength: [40, 'Price label cannot exceed 40 characters'],
    },
    acquired: {
      type: Boolean,
      default: false,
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

wishlistItemSchema.index({ workspaceId: 1, acquired: 1, createdAt: -1 });

const WishlistItem = mongoose.model('WishlistItem', wishlistItemSchema);

export default WishlistItem;
