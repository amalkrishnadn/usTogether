import Habit from '../models/habitModel.js';
import HabitLog from '../models/habitLogModel.js';
import { handleValidationErrors } from '../utils/validateRequest.js';
import { createActivity } from '../utils/createActivity.js';
import {
  emitWorkspaceEvent,
  getTodayDateKey,
  isValidDateKey,
  validateWorkspaceMembers,
} from '../utils/workspaceHelpers.js';

const POPULATE_FIELDS = [
  { path: 'assignedTo', select: 'name email avatar' },
  { path: 'createdBy', select: 'name email avatar' },
];

const shiftDateKey = (dateKey, deltaDays) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return getTodayDateKey(dt);
};

const getWeekStartKey = (dateKey) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diffToMonday);
  return getTodayDateKey(dt);
};

const computeDailyStreak = (userDateSet, todayKey) => {
  let cursor = userDateSet.has(todayKey)
    ? todayKey
    : shiftDateKey(todayKey, -1);

  if (!userDateSet.has(cursor)) return 0;

  let streak = 0;
  while (userDateSet.has(cursor)) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
};

const computeWeeklyStreak = (userDateSet, todayKey, targetDaysPerWeek) => {
  const weekCounts = new Map();
  for (const key of userDateSet) {
    const weekStart = getWeekStartKey(key);
    weekCounts.set(weekStart, (weekCounts.get(weekStart) || 0) + 1);
  }

  const currentWeek = getWeekStartKey(todayKey);
  const currentMet = (weekCounts.get(currentWeek) || 0) >= targetDaysPerWeek;
  let cursorWeek = currentMet ? currentWeek : shiftDateKey(currentWeek, -7);

  let streak = 0;
  while ((weekCounts.get(cursorWeek) || 0) >= targetDaysPerWeek) {
    streak += 1;
    cursorWeek = shiftDateKey(cursorWeek, -7);
  }
  return streak;
};

export const enrichHabit = (habit, logs, currentUserId, todayKey) => {
  const habitObj = habit.toObject ? habit.toObject() : habit;
  const userIdStr = currentUserId.toString();

  const last7Days = [];
  for (let i = 6; i >= 0; i -= 1) {
    last7Days.push(shiftDateKey(todayKey, -i));
  }

  const currentWeekStart = getWeekStartKey(todayKey);
  const logsByUser = new Map();

  for (const log of logs) {
    const uid = log.userId.toString();
    if (!logsByUser.has(uid)) logsByUser.set(uid, new Set());
    logsByUser.get(uid).add(log.dateKey);
  }

  const myDates = logsByUser.get(userIdStr) || new Set();
  const targetDays =
    habitObj.frequency === 'Daily' ? 7 : habitObj.targetDaysPerWeek || 1;

  const myWeeklyCount = Array.from(myDates).filter(
    (k) => k >= currentWeekStart && k <= todayKey
  ).length;

  const myStreak =
    habitObj.frequency === 'Daily'
      ? computeDailyStreak(myDates, todayKey)
      : computeWeeklyStreak(myDates, todayKey, habitObj.targetDaysPerWeek || 1);

  const memberStats = (habitObj.assignedTo || []).map((member) => {
    const memberId = (member._id || member).toString();
    const dates = logsByUser.get(memberId) || new Set();
    const weeklyCount = Array.from(dates).filter(
      (k) => k >= currentWeekStart && k <= todayKey
    ).length;
    const streak =
      habitObj.frequency === 'Daily'
        ? computeDailyStreak(dates, todayKey)
        : computeWeeklyStreak(dates, todayKey, habitObj.targetDaysPerWeek || 1);

    return {
      userId: memberId,
      name: member.name || 'Member',
      avatar: member.avatar || '',
      checkedInToday: dates.has(todayKey),
      streak,
      weeklyCount,
      targetDays,
      last7Days: last7Days.map((key) => ({
        dateKey: key,
        completed: dates.has(key),
      })),
    };
  });

  const isAssignedToMe = (habitObj.assignedTo || []).some(
    (m) => (m._id || m).toString() === userIdStr
  );

  const recentHistory = [...logs]
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    .slice(0, 14)
    .map((l) => ({
      _id: l._id,
      userId: l.userId.toString(),
      dateKey: l.dateKey,
      completedAt: l.completedAt,
    }));

  return {
    ...habitObj,
    isAssignedToMe,
    checkedInToday: myDates.has(todayKey),
    myStreak,
    myWeeklyCount,
    targetDays,
    memberStats,
    recentHistory,
  };
};

// @desc    Get all habits with streaks, weekly progress, and check-in history
// @route   GET /api/habits
// @access  Private (Workspace member)
export const getHabits = async (req, res, next) => {
  try {
    const todayKey = isValidDateKey(req.query.dateKey)
      ? req.query.dateKey
      : getTodayDateKey();

    const habits = await Habit.find({ workspaceId: req.workspaceId })
      .populate(POPULATE_FIELDS)
      .sort({ createdAt: -1 });

    const habitIds = habits.map((h) => h._id);
    const logs = await HabitLog.find({
      workspaceId: req.workspaceId,
      habitId: { $in: habitIds },
    }).lean();

    const logsByHabit = new Map();
    for (const log of logs) {
      const hid = log.habitId.toString();
      if (!logsByHabit.has(hid)) logsByHabit.set(hid, []);
      logsByHabit.get(hid).push(log);
    }

    const enriched = habits.map((habit) =>
      enrichHabit(
        habit,
        logsByHabit.get(habit._id.toString()) || [],
        req.user._id,
        todayKey
      )
    );

    return res.status(200).json({
      success: true,
      todayKey,
      habits: enriched,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a daily or weekly habit
// @route   POST /api/habits
// @access  Private (Workspace member)
export const createHabit = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    const { title, description, frequency, targetDaysPerWeek, assignedTo } =
      req.body;

    const memberCheck = validateWorkspaceMembers(
      assignedTo,
      req.workspace,
      req.user._id,
      'Please assign this habit to yourself, your partner, or both.'
    );
    if (!memberCheck.valid) {
      return res.status(400).json({
        success: false,
        message: memberCheck.message,
      });
    }

    const freq = frequency || 'Daily';
    const target =
      freq === 'Daily'
        ? 7
        : Math.max(1, Math.min(7, Number(targetDaysPerWeek) || 3));

    const habit = await Habit.create({
      workspaceId: req.workspaceId,
      title: title.trim(),
      description: description ? description.trim() : '',
      frequency: freq,
      targetDaysPerWeek: target,
      assignedTo: memberCheck.members,
      createdBy: req.user._id,
    });

    const populated = await Habit.findById(habit._id).populate(POPULATE_FIELDS);
    const todayKey = getTodayDateKey();
    const enriched = enrichHabit(populated, [], req.user._id, todayKey);
    emitWorkspaceEvent(req.workspaceId, 'habit:created', enriched);

    await createActivity({
      workspaceId: req.workspaceId, members: req.workspace.members,
      actor: req.user._id,
      action: 'created',
      entityType: 'habit',
      entityId: habit._id,
      entityTitle: habit.title,
      message: `${req.user.name.split(' ')[0]} created ${habit.frequency.toLowerCase()} habit "${habit.title}".`,
    });

    return res.status(201).json({
      success: true,
      message: 'Habit created.',
      habit: enriched,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a habit (equal permissions)
// @route   PUT /api/habits/:id
// @access  Private (Workspace member)
export const updateHabit = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    const habit = await Habit.findOne({
      _id: req.params.id,
      workspaceId: req.workspaceId,
    });

    if (!habit) {
      return res.status(404).json({
        success: false,
        message: 'Habit not found in your workspace.',
      });
    }

    const { title, description, frequency, targetDaysPerWeek, assignedTo } =
      req.body;

    if (assignedTo !== undefined) {
      const memberCheck = validateWorkspaceMembers(
        assignedTo,
        req.workspace,
        req.user._id,
        'Please assign this habit to yourself, your partner, or both.'
      );
      if (!memberCheck.valid) {
        return res.status(400).json({
          success: false,
          message: memberCheck.message,
        });
      }
      habit.assignedTo = memberCheck.members;
    }

    if (title !== undefined) habit.title = title.trim();
    if (description !== undefined) habit.description = description.trim();
    if (frequency !== undefined) habit.frequency = frequency;
    if (targetDaysPerWeek !== undefined) {
      habit.targetDaysPerWeek =
        habit.frequency === 'Daily'
          ? 7
          : Math.max(1, Math.min(7, Number(targetDaysPerWeek) || 3));
    } else if (frequency === 'Daily') {
      habit.targetDaysPerWeek = 7;
    }

    await habit.save();

    const populated = await Habit.findById(habit._id).populate(POPULATE_FIELDS);
    const logs = await HabitLog.find({
      workspaceId: req.workspaceId,
      habitId: habit._id,
    }).lean();
    const enriched = enrichHabit(
      populated,
      logs,
      req.user._id,
      getTodayDateKey()
    );

    emitWorkspaceEvent(req.workspaceId, 'habit:updated', enriched);
    await createActivity({
      workspaceId: req.workspaceId, members: req.workspace.members, actor: req.user._id, action: 'updated',
      entityType: 'habit', entityId: habit._id, entityTitle: habit.title,
      message: `${req.user.name.split(' ')[0]} edited habit "${habit.title}".`,
    });

    return res.status(200).json({
      success: true,
      message: 'Habit updated.',
      habit: enriched,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a habit and its check-in history
// @route   DELETE /api/habits/:id
// @access  Private (Workspace member)
export const deleteHabit = async (req, res, next) => {
  try {
    const habit = await Habit.findOneAndDelete({
      _id: req.params.id,
      workspaceId: req.workspaceId,
    });

    if (!habit) {
      return res.status(404).json({
        success: false,
        message: 'Habit not found in your workspace.',
      });
    }

    await HabitLog.deleteMany({
      habitId: habit._id,
      workspaceId: req.workspaceId,
    });

    emitWorkspaceEvent(req.workspaceId, 'habit:deleted', { _id: habit._id });

    await createActivity({
      workspaceId: req.workspaceId, members: req.workspace.members,
      actor: req.user._id,
      action: 'deleted',
      entityType: 'habit',
      entityId: habit._id,
      entityTitle: habit.title,
      message: `${req.user.name.split(' ')[0]} removed habit "${habit.title}".`,
    });

    return res.status(200).json({
      success: true,
      message: 'Habit deleted.',
      habitId: habit._id,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Record a habit check-in (duplicate check-ins prevented per habit, user, date)
// @route   POST /api/habits/:id/checkin
// @access  Private (Workspace member)
export const checkInHabit = async (req, res, next) => {
  try {
    const habit = await Habit.findOne({
      _id: req.params.id,
      workspaceId: req.workspaceId,
    }).populate(POPULATE_FIELDS);

    if (!habit) {
      return res.status(404).json({
        success: false,
        message: 'Habit not found in your workspace.',
      });
    }

    const isAssigned = habit.assignedTo.some((member) =>
      (member._id || member).equals(req.user._id)
    );
    if (!isAssigned) {
      return res.status(403).json({
        success: false,
        message: 'This habit is assigned only to your partner.',
      });
    }

    const dateKey = isValidDateKey(req.body?.dateKey)
      ? req.body.dateKey
      : getTodayDateKey();

    const existing = await HabitLog.findOne({
      habitId: habit._id,
      userId: req.user._id,
      dateKey,
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'Already checked in for this date.',
      });
    }

    try {
      await HabitLog.create({
        workspaceId: req.workspaceId,
        habitId: habit._id,
        userId: req.user._id,
        dateKey,
      });
    } catch (err) {
      if (err.code === 11000) {
        return res.status(409).json({
          success: false,
          message: 'Already checked in for this date.',
        });
      }
      throw err;
    }

    const logs = await HabitLog.find({
      workspaceId: req.workspaceId,
      habitId: habit._id,
    }).lean();

    const enriched = enrichHabit(habit, logs, req.user._id, dateKey);
    emitWorkspaceEvent(req.workspaceId, 'habit:updated', enriched);

    await createActivity({
      workspaceId: req.workspaceId, members: req.workspace.members,
      actor: req.user._id,
      action: 'checked_in',
      entityType: 'habit',
      entityId: habit._id,
      entityTitle: habit.title,
      message: `${req.user.name.split(' ')[0]} checked in "${habit.title}".`,
    });

    return res.status(201).json({
      success: true,
      message: 'Habit checked in!',
      habit: enriched,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Undo a habit check-in for a specific date
// @route   DELETE /api/habits/:id/checkin
// @access  Private (Workspace member)
export const undoCheckInHabit = async (req, res, next) => {
  try {
    const habit = await Habit.findOne({
      _id: req.params.id,
      workspaceId: req.workspaceId,
    }).populate(POPULATE_FIELDS);

    if (!habit) {
      return res.status(404).json({
        success: false,
        message: 'Habit not found in your workspace.',
      });
    }

    const dateKey = isValidDateKey(req.query?.dateKey)
      ? req.query.dateKey
      : getTodayDateKey();

    const removed = await HabitLog.findOneAndDelete({
      habitId: habit._id,
      userId: req.user._id,
      dateKey,
    });

    const logs = await HabitLog.find({
      workspaceId: req.workspaceId,
      habitId: habit._id,
    }).lean();

    const enriched = enrichHabit(habit, logs, req.user._id, dateKey);
    emitWorkspaceEvent(req.workspaceId, 'habit:updated', enriched);
    if (removed) await createActivity({
      workspaceId: req.workspaceId, members: req.workspace.members, actor: req.user._id, action: 'reopened',
      entityType: 'habit', entityId: habit._id, entityTitle: habit.title,
      message: `${req.user.name.split(' ')[0]} removed a check-in for "${habit.title}".`,
    });

    return res.status(200).json({
      success: true,
      message: 'Check-in removed.',
      habit: enriched,
    });
  } catch (error) {
    next(error);
  }
};
