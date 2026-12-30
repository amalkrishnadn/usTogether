import BucketItem from '../models/bucketModel.js';
import { handleValidationErrors } from '../utils/validateRequest.js';
import { createActivity } from '../utils/createActivity.js';
import { emitWorkspaceEvent } from '../utils/workspaceHelpers.js';

const POPULATE_FIELDS = [{ path: 'createdBy', select: 'name email avatar' }];

// @desc    Get bucket list items for the workspace
// @route   GET /api/bucket
// @access  Private (Workspace member)
export const getBucketItems = async (req, res, next) => {
  try {
    const items = await BucketItem.find({ workspaceId: req.workspaceId })
      .populate(POPULATE_FIELDS)
      .sort({ completed: 1, createdAt: -1 });

    const pendingCount = items.filter((i) => !i.completed).length;
    const completedCount = items.length - pendingCount;

    return res.status(200).json({
      success: true,
      items,
      summary: {
        total: items.length,
        pending: pendingCount,
        completed: completedCount,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add a bucket list item
// @route   POST /api/bucket
// @access  Private (Workspace member)
export const createBucketItem = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    const { title, description, category, location } = req.body;

    const item = await BucketItem.create({
      workspaceId: req.workspaceId,
      title: title.trim(),
      description: description ? description.trim() : '',
      category: category || 'Experience',
      location: location ? location.trim() : '',
      createdBy: req.user._id,
    });

    const populated = await BucketItem.findById(item._id).populate(
      POPULATE_FIELDS
    );
    emitWorkspaceEvent(req.workspaceId, 'bucket:created', populated);

    await createActivity({
      workspaceId: req.workspaceId, members: req.workspace.members,
      actor: req.user._id,
      action: 'created',
      entityType: 'bucket',
      entityId: item._id,
      entityTitle: item.title,
      message: `${req.user.name.split(' ')[0]} added "${item.title}" to the bucket list.`,
    });

    return res.status(201).json({
      success: true,
      message: 'Added to bucket list.',
      item: populated,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update or toggle completion of a bucket list item
// @route   PUT /api/bucket/:id
// @access  Private (Workspace member)
export const updateBucketItem = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    const item = await BucketItem.findOne({
      _id: req.params.id,
      workspaceId: req.workspaceId,
    });

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Bucket list item not found in your workspace.',
      });
    }

    const wasCompleted = item.completed;
    const { title, description, category, location, completed } = req.body;

    if (title !== undefined) item.title = title.trim();
    if (description !== undefined) item.description = description.trim();
    if (category !== undefined) item.category = category;
    if (location !== undefined) item.location = location.trim();
    if (completed !== undefined) {
      item.completed = Boolean(completed);
      item.completedAt = item.completed ? new Date() : null;
    }

    await item.save();

    const populated = await BucketItem.findById(item._id).populate(
      POPULATE_FIELDS
    );
    emitWorkspaceEvent(req.workspaceId, 'bucket:updated', populated);

    const action = !wasCompleted && item.completed ? 'completed' : wasCompleted && !item.completed ? 'reopened' : 'updated';
    await createActivity({
      workspaceId: req.workspaceId, members: req.workspace.members, actor: req.user._id, action,
      entityType: 'bucket', entityId: item._id, entityTitle: item.title,
      message: `${req.user.name.split(' ')[0]} ${action === 'completed' ? 'checked off' : action === 'reopened' ? 'reopened' : 'edited'} "${item.title}" on the bucket list.`,
    });

    return res.status(200).json({
      success: true,
      message: 'Bucket list item updated.',
      item: populated,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a bucket list item
// @route   DELETE /api/bucket/:id
// @access  Private (Workspace member)
export const deleteBucketItem = async (req, res, next) => {
  try {
    const item = await BucketItem.findOneAndDelete({
      _id: req.params.id,
      workspaceId: req.workspaceId,
    });

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Bucket list item not found in your workspace.',
      });
    }

    emitWorkspaceEvent(req.workspaceId, 'bucket:deleted', { _id: item._id });
    await createActivity({
      workspaceId: req.workspaceId, members: req.workspace.members, actor: req.user._id, action: 'deleted',
      entityType: 'bucket', entityId: item._id, entityTitle: item.title,
      message: `${req.user.name.split(' ')[0]} removed "${item.title}" from the bucket list.`,
    });

    return res.status(200).json({
      success: true,
      message: 'Bucket list item removed.',
      itemId: item._id,
    });
  } catch (error) {
    next(error);
  }
};
