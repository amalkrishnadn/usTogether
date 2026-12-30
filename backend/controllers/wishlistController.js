import WishlistItem from '../models/wishlistModel.js';
import { handleValidationErrors } from '../utils/validateRequest.js';
import { createActivity } from '../utils/createActivity.js';
import { emitWorkspaceEvent } from '../utils/workspaceHelpers.js';

const POPULATE_FIELDS = [{ path: 'createdBy', select: 'name email avatar' }];

// @desc    Get wishlist items for the workspace
// @route   GET /api/wishlist
// @access  Private (Workspace member)
export const getWishlistItems = async (req, res, next) => {
  try {
    const items = await WishlistItem.find({ workspaceId: req.workspaceId })
      .populate(POPULATE_FIELDS)
      .sort({ acquired: 1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      items,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add a wishlist item
// @route   POST /api/wishlist
// @access  Private (Workspace member)
export const createWishlistItem = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    const { title, description, link, kind, estimatedPrice } = req.body;

    const item = await WishlistItem.create({
      workspaceId: req.workspaceId,
      title: title.trim(),
      description: description ? description.trim() : '',
      link: link ? link.trim() : '',
      kind: kind || 'Buy',
      estimatedPrice: estimatedPrice ? estimatedPrice.trim() : '',
      createdBy: req.user._id,
    });

    const populated = await WishlistItem.findById(item._id).populate(
      POPULATE_FIELDS
    );
    emitWorkspaceEvent(req.workspaceId, 'wishlist:created', populated);

    await createActivity({
      workspaceId: req.workspaceId, members: req.workspace.members,
      actor: req.user._id,
      action: 'created',
      entityType: 'wishlist',
      entityId: item._id,
      entityTitle: item.title,
      message: `${req.user.name.split(' ')[0]} added "${item.title}" to the wishlist.`,
    });

    return res.status(201).json({
      success: true,
      message: 'Added to wishlist.',
      item: populated,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a wishlist item
// @route   PUT /api/wishlist/:id
// @access  Private (Workspace member)
export const updateWishlistItem = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    const item = await WishlistItem.findOne({
      _id: req.params.id,
      workspaceId: req.workspaceId,
    });

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Wishlist item not found in your workspace.',
      });
    }

    const wasAcquired = item.acquired;
    const { title, description, link, kind, estimatedPrice, acquired } =
      req.body;

    if (title !== undefined) item.title = title.trim();
    if (description !== undefined) item.description = description.trim();
    if (link !== undefined) item.link = link.trim();
    if (kind !== undefined) item.kind = kind;
    if (estimatedPrice !== undefined)
      item.estimatedPrice = estimatedPrice.trim();
    if (acquired !== undefined) item.acquired = Boolean(acquired);

    await item.save();

    const populated = await WishlistItem.findById(item._id).populate(
      POPULATE_FIELDS
    );
    emitWorkspaceEvent(req.workspaceId, 'wishlist:updated', populated);
    const action = !wasAcquired && item.acquired ? 'completed' : wasAcquired && !item.acquired ? 'reopened' : 'updated';
    await createActivity({
      workspaceId: req.workspaceId, members: req.workspace.members, actor: req.user._id, action,
      entityType: 'wishlist', entityId: item._id, entityTitle: item.title,
      message: `${req.user.name.split(' ')[0]} ${action === 'completed' ? 'acquired' : action === 'reopened' ? 'marked pending' : 'edited'} "${item.title}" on the wishlist.`,
    });

    return res.status(200).json({
      success: true,
      message: 'Wishlist item updated.',
      item: populated,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a wishlist item
// @route   DELETE /api/wishlist/:id
// @access  Private (Workspace member)
export const deleteWishlistItem = async (req, res, next) => {
  try {
    const item = await WishlistItem.findOneAndDelete({
      _id: req.params.id,
      workspaceId: req.workspaceId,
    });

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Wishlist item not found in your workspace.',
      });
    }

    emitWorkspaceEvent(req.workspaceId, 'wishlist:deleted', { _id: item._id });
    await createActivity({
      workspaceId: req.workspaceId, members: req.workspace.members, actor: req.user._id, action: 'deleted',
      entityType: 'wishlist', entityId: item._id, entityTitle: item.title,
      message: `${req.user.name.split(' ')[0]} removed "${item.title}" from the wishlist.`,
    });

    return res.status(200).json({
      success: true,
      message: 'Wishlist item removed.',
      itemId: item._id,
    });
  } catch (error) {
    next(error);
  }
};
