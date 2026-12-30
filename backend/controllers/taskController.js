import mongoose from 'mongoose';
import Task from '../models/taskModel.js';
import { getIO } from '../sockets/socket.js';
import { handleValidationErrors } from '../utils/validateRequest.js';
import { createActivity } from '../utils/createActivity.js';
import { createNotification } from '../utils/createNotification.js';

const POPULATE_FIELDS = [
  { path: 'createdBy', select: 'name email avatar' },
  { path: 'assignedTo', select: 'name email avatar' },
  { path: 'completedBy', select: 'name email avatar' },
];

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getStartOfTodayUTC = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
};

const parseDueDate = (value) => {
  if (!value) return null;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00.000Z`);
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const validateAssignees = (assignedToInput, workspace, fallbackUserId) => {
  if (assignedToInput === undefined) {
    return { valid: true, assignees: [fallbackUserId] };
  }

  if (!Array.isArray(assignedToInput) || assignedToInput.length === 0) {
    return {
      valid: false,
      message: 'Please assign the task to yourself, your partner, or both.',
    };
  }

  const memberSet = new Set(workspace.members.map((id) => id.toString()));
  const uniqueIds = [];

  for (const rawId of assignedToInput) {
    const idStr = rawId?.toString();
    if (!idStr || !mongoose.Types.ObjectId.isValid(idStr) || !memberSet.has(idStr)) {
      return {
        valid: false,
        message: 'Tasks can only be assigned to active members of your workspace.',
      };
    }
    if (!uniqueIds.includes(idStr)) {
      uniqueIds.push(idStr);
    }
  }

  return { valid: true, assignees: uniqueIds };
};

const COMPLETED_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

export const purgeExpiredCompletedTasks = async (workspaceId) => {
  const cutoff = new Date(Date.now() - COMPLETED_RETENTION_MS);
  await Task.deleteMany({
    workspaceId,
    status: 'Completed',
    $or: [
      { completedAt: { $lte: cutoff } },
      { completedAt: null, updatedAt: { $lte: cutoff } },
    ],
  });
};

const emitWorkspaceTaskEvent = (workspaceId, eventName, payload) => {
  const io = getIO();
  if (io) {
    io.to(`workspace:${workspaceId.toString()}`).emit(eventName, payload);
  }
};

// @desc    Get tasks for authenticated user's workspace with filtering & sorting
// @route   GET /api/tasks
// @access  Private (Workspace member)
export const getTasks = async (req, res, next) => {
  try {
    await purgeExpiredCompletedTasks(req.workspaceId);

    const {
      view = 'all',
      status,
      priority,
      category,
      assignedTo,
      overdue,
      search,
      sort = 'newest',
    } = req.query;

    const filter = { workspaceId: req.workspaceId };
    const partnerId = req.workspace.members.find(
      (id) => !id.equals(req.user._id)
    );

    if (view === 'mine') {
      filter.assignedTo = req.user._id;
    } else if (view === 'partner') {
      if (!partnerId) {
        return res.status(200).json({
          success: true,
          tasks: [],
          summary: { total: 0, pending: 0, inProgress: 0, completed: 0, overdue: 0 },
        });
      }
      filter.assignedTo = partnerId;
    }

    if (status && status !== 'All') {
      filter.status = status;
    }

    if (priority && priority !== 'All') {
      filter.priority = priority;
    }

    if (category && category !== 'All') {
      filter.category = category;
    }

    if (assignedTo && assignedTo !== 'All') {
      if (assignedTo === 'both') {
        if (req.workspace.members.length < 2) {
          return res.status(200).json({
            success: true,
            tasks: [],
            summary: { total: 0, pending: 0, inProgress: 0, completed: 0, overdue: 0 },
          });
        }
        filter.assignedTo = { $all: req.workspace.members };
      } else if (mongoose.Types.ObjectId.isValid(assignedTo)) {
        filter.assignedTo = new mongoose.Types.ObjectId(assignedTo);
      }
    }

    const startOfToday = getStartOfTodayUTC();
    if (overdue === 'true') {
      filter.dueDate = { $ne: null, $lt: startOfToday };
      filter.status = { $ne: 'Completed' };
    }

    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ title: regex }, { description: regex }];
    }

    const unfiltered = Object.keys(filter).length === 1;
    const [tasks, summaryRows] = await Promise.all([
      Task.find(filter).populate(POPULATE_FIELDS).sort({ createdAt: -1 }).lean(),
      unfiltered ? Promise.resolve(null) : Task.find({ workspaceId: req.workspaceId }, 'status dueDate').lean(),
    ]);

    // Always place incomplete tasks above completed tasks; newest tasks at top by default
    const priorityRank = { High: 3, Medium: 2, Low: 1 };
    tasks.sort((a, b) => {
      const aCompleted = a.status === 'Completed';
      const bCompleted = b.status === 'Completed';
      if (aCompleted !== bCompleted) {
        return aCompleted ? 1 : -1;
      }

      if (aCompleted && bCompleted) {
        return (
          new Date(b.completedAt || b.updatedAt) -
          new Date(a.completedAt || a.updatedAt)
        );
      }

      if (sort === 'dueDate_asc') {
        if (!a.dueDate && !b.dueDate) return new Date(b.createdAt) - new Date(a.createdAt);
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate) - new Date(b.dueDate);
      }
      if (sort === 'dueDate_desc') {
        if (!a.dueDate && !b.dueDate) return new Date(b.createdAt) - new Date(a.createdAt);
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(b.dueDate) - new Date(a.dueDate);
      }
      if (sort === 'priority') {
        const diff = (priorityRank[b.priority] || 0) - (priorityRank[a.priority] || 0);
        if (diff !== 0) return diff;
        return new Date(b.createdAt) - new Date(a.createdAt);
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

    // Workspace-wide summary counts
    const allWorkspaceTasks = summaryRows || tasks;

    const summary = allWorkspaceTasks.reduce(
      (acc, item) => {
        acc.total += 1;
        if (item.status === 'Pending') acc.pending += 1;
        if (item.status === 'In Progress') acc.inProgress += 1;
        if (item.status === 'Completed') acc.completed += 1;
        if (
          item.dueDate &&
          new Date(item.dueDate) < startOfToday &&
          item.status !== 'Completed'
        ) {
          acc.overdue += 1;
        }
        return acc;
      },
      { total: 0, pending: 0, inProgress: 0, completed: 0, overdue: 0 }
    );

    return res.status(200).json({
      success: true,
      tasks,
      summary,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new task in the workspace
// @route   POST /api/tasks
// @access  Private (Workspace member)
export const createTask = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    const { title, description, assignedTo, priority, status, category, dueDate } =
      req.body;

    const assigneeCheck = validateAssignees(
      assignedTo,
      req.workspace,
      req.user._id
    );
    if (!assigneeCheck.valid) {
      return res.status(400).json({
        success: false,
        message: assigneeCheck.message,
      });
    }

    const finalStatus = status || 'Pending';
    const isCompleted = finalStatus === 'Completed';

    if (
      isCompleted &&
      !assigneeCheck.assignees.some(
        (id) => id.toString() === req.user._id.toString()
      )
    ) {
      return res.status(403).json({
        success: false,
        message: 'Only the assigned person can mark this task as completed.',
      });
    }

    const task = await Task.create({
      workspaceId: req.workspaceId,
      title: title.trim(),
      description: description ? description.trim() : '',
      createdBy: req.user._id,
      assignedTo: assigneeCheck.assignees,
      priority: priority || 'Medium',
      status: finalStatus,
      category: category || 'Personal',
      dueDate: parseDueDate(dueDate),
      completedAt: isCompleted ? new Date() : null,
      completedBy: isCompleted ? req.user._id : null,
    });

    const populated = await Task.populate(task.toObject(), POPULATE_FIELDS);
    emitWorkspaceTaskEvent(req.workspaceId, 'task:created', populated);

    const actorFirst = req.user.name.split(' ')[0];
    const activity = createActivity({
      workspaceId: req.workspaceId,
      actor: req.user._id,
      action: 'created',
      entityType: 'task',
      entityId: task._id,
      entityTitle: task.title,
      message: `${actorFirst} created task "${task.title}".`,
    });

    const partnerRecipients = assigneeCheck.assignees.filter(
      (id) => id.toString() !== req.user._id.toString()
    );
    const notifications = partnerRecipients.map((recipientId) => createNotification({
        workspaceId: req.workspaceId,
        recipient: recipientId,
        actor: req.user._id,
        type: 'task_assigned',
        title: 'New task assigned',
        message: `${actorFirst} assigned you "${task.title}".`,
        entityType: 'task',
        entityId: task._id,
        link: '/tasks',
      }));
    await Promise.all([activity, ...notifications]);

    return res.status(201).json({
      success: true,
      message: 'Task created.',
      task: populated,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update an existing task in the workspace (equal permissions)
// @route   PUT /api/tasks/:id
// @access  Private (Workspace member)
export const updateTask = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    const task = await Task.findOne({
      _id: req.params.id,
      workspaceId: req.workspaceId,
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found in your workspace.',
      });
    }

    const prevStatus = task.status;
    const prevAssignees = new Set(task.assignedTo.map((id) => id.toString()));

    const { title, description, assignedTo, priority, status, category, dueDate } =
      req.body;

    if (assignedTo !== undefined) {
      const assigneeCheck = validateAssignees(
        assignedTo,
        req.workspace,
        req.user._id
      );
      if (!assigneeCheck.valid) {
        return res.status(400).json({
          success: false,
          message: assigneeCheck.message,
        });
      }
      task.assignedTo = assigneeCheck.assignees;
    }

    if (title !== undefined) task.title = title.trim();
    if (description !== undefined) task.description = description.trim();
    if (priority !== undefined) task.priority = priority;
    if (category !== undefined) task.category = category;
    if (dueDate !== undefined) task.dueDate = parseDueDate(dueDate);

    if (status !== undefined && status !== task.status) {
      const touchesCompleted = status === 'Completed' || task.status === 'Completed';
      const isCurrentAssignee = task.assignedTo.some((id) =>
        id.equals(req.user._id)
      );

      if (touchesCompleted && task.assignedTo.length > 0 && !isCurrentAssignee) {
        return res.status(403).json({
          success: false,
          message:
            task.status === 'Completed'
              ? 'Only the assigned person can reopen a completed task.'
              : 'Only the assigned person can mark this task as completed.',
        });
      }

      task.status = status;
      if (status === 'Completed') {
        task.completedAt = new Date();
        task.completedBy = req.user._id;
      } else {
        task.completedAt = null;
        task.completedBy = null;
      }
    }

    await task.save();

    const populated = await Task.populate(task.toObject(), POPULATE_FIELDS);
    emitWorkspaceTaskEvent(req.workspaceId, 'task:updated', populated);

    const actorFirst = req.user.name.split(' ')[0];
    const becameCompleted = prevStatus !== 'Completed' && task.status === 'Completed';
    const becameReopened = prevStatus === 'Completed' && task.status !== 'Completed';

    const activity = createActivity({
      workspaceId: req.workspaceId,
      actor: req.user._id,
      action: becameCompleted ? 'completed' : becameReopened ? 'reopened' : 'updated',
      entityType: 'task',
      entityId: task._id,
      entityTitle: task.title,
      message: becameCompleted
        ? `${actorFirst} completed "${task.title}".`
        : becameReopened
        ? `${actorFirst} reopened "${task.title}".`
        : `${actorFirst} updated task "${task.title}".`,
    });

    const partnerId = req.workspace.members.find(
      (id) => !id.equals(req.user._id)
    );

    const notifications = [];
    if (becameCompleted && partnerId) {
      notifications.push(createNotification({
        workspaceId: req.workspaceId,
        recipient: partnerId,
        actor: req.user._id,
        type: 'task_completed',
        title: 'Task completed',
        message: `${actorFirst} completed "${task.title}".`,
        entityType: 'task',
        entityId: task._id,
        link: '/tasks',
      }));
    } else if (assignedTo !== undefined) {
      for (const id of task.assignedTo) {
        const idStr = id.toString();
        if (idStr !== req.user._id.toString() && !prevAssignees.has(idStr)) {
          notifications.push(createNotification({
            workspaceId: req.workspaceId,
            recipient: idStr,
            actor: req.user._id,
            type: 'task_assigned',
            title: 'Task assigned to you',
            message: `${actorFirst} assigned you "${task.title}".`,
            entityType: 'task',
            entityId: task._id,
            link: '/tasks',
          }));
        }
      }
    }

    await Promise.all([activity, ...notifications]);
    return res.status(200).json({
      success: true,
      message: 'Task updated.',
      task: populated,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a task in the workspace (equal permissions)
// @route   DELETE /api/tasks/:id
// @access  Private (Workspace member)
export const deleteTask = async (req, res, next) => {
  try {
    const task = await Task.findOneAndDelete({
      _id: req.params.id,
      workspaceId: req.workspaceId,
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found in your workspace.',
      });
    }

    emitWorkspaceTaskEvent(req.workspaceId, 'task:deleted', { _id: task._id });

    await createActivity({
      workspaceId: req.workspaceId,
      actor: req.user._id,
      action: 'deleted',
      entityType: 'task',
      entityId: task._id,
      entityTitle: task.title,
      message: `${req.user.name.split(' ')[0]} deleted task "${task.title}".`,
    });

    return res.status(200).json({
      success: true,
      message: 'Task deleted.',
      taskId: task._id,
    });
  } catch (error) {
    next(error);
  }
};
