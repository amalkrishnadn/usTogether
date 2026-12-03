import Goal from '../models/goalModel.js';
import { handleValidationErrors } from '../utils/validateRequest.js';
import { createActivity } from '../utils/createActivity.js';
import { createNotification } from '../utils/createNotification.js';
import {
  emitWorkspaceEvent,
  validateWorkspaceMembers,
} from '../utils/workspaceHelpers.js';

const POPULATE_FIELDS = [
  { path: 'assignedTo', select: 'name email avatar' },
  { path: 'createdBy', select: 'name email avatar' },
];

// @desc    Get all goals for the workspace
// @route   GET /api/goals
// @access  Private (Workspace member)
export const getGoals = async (req, res, next) => {
  try {
    const { type, status } = req.query;
    const filter = { workspaceId: req.workspaceId };

    if (type && type !== 'All') {
      filter.type = type;
    }

    if (status && status !== 'All') {
      filter.status = status;
    }

    const goals = await Goal.find(filter)
      .populate(POPULATE_FIELDS)
      .sort({ status: 1, targetDate: 1, createdAt: -1 });

    const allGoals = await Goal.find(
      { workspaceId: req.workspaceId },
      'status progress type'
    ).lean();

    const summary = allGoals.reduce(
      (acc, g) => {
        acc.total += 1;
        if (g.status === 'Active') acc.active += 1;
        if (g.status === 'Paused') acc.paused += 1;
        if (g.status === 'Completed') acc.completed += 1;
        acc.progressSum += g.progress || 0;
        return acc;
      },
      { total: 0, active: 0, paused: 0, completed: 0, progressSum: 0 }
    );

    const averageProgress =
      summary.total > 0 ? Math.round(summary.progressSum / summary.total) : 0;

    return res.status(200).json({
      success: true,
      goals,
      summary: {
        total: summary.total,
        active: summary.active,
        paused: summary.paused,
        completed: summary.completed,
        averageProgress,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create an individual or shared goal
// @route   POST /api/goals
// @access  Private (Workspace member)
export const createGoal = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    const { title, description, type, assignedTo, targetDate, progress, status } =
      req.body;

    const goalType = type || 'Shared';
    const defaultMembers =
      goalType === 'Shared' ? req.workspace.members : [req.user._id];

    const memberCheck = validateWorkspaceMembers(
      assignedTo !== undefined ? assignedTo : defaultMembers,
      req.workspace,
      req.user._id,
      'Please assign this goal to at least one member.'
    );
    if (!memberCheck.valid) {
      return res.status(400).json({
        success: false,
        message: memberCheck.message,
      });
    }

    let nextProgress = progress !== undefined ? Number(progress) : 0;
    let nextStatus = status || 'Active';

    if (nextStatus === 'Completed' && progress === undefined) {
      nextProgress = 100;
    } else if (nextProgress >= 100 && nextStatus !== 'Paused') {
      nextProgress = 100;
      nextStatus = 'Completed';
    }

    const goal = await Goal.create({
      workspaceId: req.workspaceId,
      title: title.trim(),
      description: description ? description.trim() : '',
      type: goalType,
      assignedTo: memberCheck.members,
      targetDate: targetDate ? new Date(targetDate) : null,
      progress: nextProgress,
      status: nextStatus,
      createdBy: req.user._id,
    });

    const populated = await Goal.findById(goal._id).populate(POPULATE_FIELDS);
    emitWorkspaceEvent(req.workspaceId, 'goal:created', populated);

    const actorFirst = req.user.name.split(' ')[0];
    await createActivity({
      workspaceId: req.workspaceId,
      actor: req.user._id,
      action: 'created',
      entityType: 'goal',
      entityId: goal._id,
      entityTitle: goal.title,
      message: `${actorFirst} added goal "${goal.title}".`,
    });

    const partnerId = req.workspace.members.find(
      (id) => !id.equals(req.user._id)
    );
    if (partnerId && goal.type === 'Shared') {
      await createNotification({
        workspaceId: req.workspaceId,
        recipient: partnerId,
        actor: req.user._id,
        type: 'goal_updated',
        title: 'New shared goal',
        message: `${actorFirst} added a shared goal: "${goal.title}".`,
        entityType: 'goal',
        entityId: goal._id,
        link: '/goals',
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Goal created.',
      goal: populated,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update goal details, progress, or status
// @route   PUT /api/goals/:id
// @access  Private (Workspace member)
export const updateGoal = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    const goal = await Goal.findOne({
      _id: req.params.id,
      workspaceId: req.workspaceId,
    });

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: 'Goal not found in your workspace.',
      });
    }

    const { title, description, type, assignedTo, targetDate, progress, status } =
      req.body;

    if (assignedTo !== undefined) {
      const memberCheck = validateWorkspaceMembers(
        assignedTo,
        req.workspace,
        req.user._id,
        'Please assign this goal to at least one member.'
      );
      if (!memberCheck.valid) {
        return res.status(400).json({
          success: false,
          message: memberCheck.message,
        });
      }
      goal.assignedTo = memberCheck.members;
    }

    if (title !== undefined) goal.title = title.trim();
    if (description !== undefined) goal.description = description.trim();
    if (type !== undefined) goal.type = type;
    if (targetDate !== undefined) {
      goal.targetDate = targetDate ? new Date(targetDate) : null;
    }

    if (progress !== undefined) {
      goal.progress = Math.max(0, Math.min(100, Number(progress)));
      if (goal.progress === 100 && status === undefined && goal.status !== 'Paused') {
        goal.status = 'Completed';
      } else if (
        goal.progress < 100 &&
        status === undefined &&
        goal.status === 'Completed'
      ) {
        goal.status = 'Active';
      }
    }

    if (status !== undefined) {
      goal.status = status;
      if (status === 'Completed' && progress === undefined && goal.progress < 100) {
        goal.progress = 100;
      }
    }

    await goal.save();

    const populated = await Goal.findById(goal._id).populate(POPULATE_FIELDS);
    emitWorkspaceEvent(req.workspaceId, 'goal:updated', populated);

    const actorFirst = req.user.name.split(' ')[0];
    await createActivity({
      workspaceId: req.workspaceId,
      actor: req.user._id,
      action: goal.status === 'Completed' ? 'completed' : 'updated',
      entityType: 'goal',
      entityId: goal._id,
      entityTitle: goal.title,
      message: `${actorFirst} updated goal "${goal.title}" (${goal.progress}%).`,
    });

    const partnerId = req.workspace.members.find(
      (id) => !id.equals(req.user._id)
    );
    if (partnerId) {
      await createNotification({
        workspaceId: req.workspaceId,
        recipient: partnerId,
        actor: req.user._id,
        type: 'goal_updated',
        title: 'Goal updated',
        message: `${actorFirst} updated "${goal.title}" to ${goal.progress}%.`,
        entityType: 'goal',
        entityId: goal._id,
        link: '/goals',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Goal updated.',
      goal: populated,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a goal
// @route   DELETE /api/goals/:id
// @access  Private (Workspace member)
export const deleteGoal = async (req, res, next) => {
  try {
    const goal = await Goal.findOneAndDelete({
      _id: req.params.id,
      workspaceId: req.workspaceId,
    });

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: 'Goal not found in your workspace.',
      });
    }

    emitWorkspaceEvent(req.workspaceId, 'goal:deleted', { _id: goal._id });

    await createActivity({
      workspaceId: req.workspaceId,
      actor: req.user._id,
      action: 'deleted',
      entityType: 'goal',
      entityId: goal._id,
      entityTitle: goal.title,
      message: `${req.user.name.split(' ')[0]} deleted goal "${goal.title}".`,
    });

    return res.status(200).json({
      success: true,
      message: 'Goal deleted.',
      goalId: goal._id,
    });
  } catch (error) {
    next(error);
  }
};
