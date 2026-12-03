import Activity from '../models/activityModel.js';

// @desc    Get workspace activity timeline
// @route   GET /api/activities
// @access  Private (Workspace member)
export const getActivities = async (req, res, next) => {
  try {
    const { entityType, limit = 40, page = 1 } = req.query;
    const filter = { workspaceId: req.workspaceId };

    if (entityType && entityType !== 'All') {
      filter.entityType = entityType;
    }

    const parsedLimit = Math.min(100, Math.max(1, Number(limit) || 40));
    const parsedPage = Math.max(1, Number(page) || 1);
    const skip = (parsedPage - 1) * parsedLimit;

    const [activities, total] = await Promise.all([
      Activity.find(filter)
        .populate('actor', 'name email avatar')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parsedLimit),
      Activity.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      activities,
      pagination: {
        total,
        page: parsedPage,
        limit: parsedLimit,
        hasMore: skip + activities.length < total,
      },
    });
  } catch (error) {
    next(error);
  }
};
