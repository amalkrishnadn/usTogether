import mongoose from 'mongoose';

export const SHOPPING_CATEGORIES = ['Groceries', 'Household', 'Personal care', 'Other'];

const shoppingItemSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    titleKey: { type: String, required: true, select: false },
    quantity: { type: String, default: '1', trim: true, maxlength: 40, required: true },
    category: { type: String, enum: SHOPPING_CATEGORIES, default: 'Groceries', required: true },
    checked: { type: Boolean, default: false },
    checkedAt: { type: Date, default: null },
    checkedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    revision: { type: Number, required: true, default: 1, min: 1 },
  },
  { timestamps: true }
);

// One entry per normalized name in each shared list. Distinct workspaces can use the same name.
shoppingItemSchema.index({ workspaceId: 1, titleKey: 1 }, { unique: true });
shoppingItemSchema.index({ workspaceId: 1, checked: 1, createdAt: -1 });

export default mongoose.model('ShoppingItem', shoppingItemSchema);
