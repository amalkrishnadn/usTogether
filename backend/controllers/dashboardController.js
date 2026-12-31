import Task from '../models/taskModel.js';
import Event from '../models/eventModel.js';
import Goal from '../models/goalModel.js';
import Habit from '../models/habitModel.js';
import HabitLog from '../models/habitLogModel.js';
import Activity from '../models/activityModel.js';
import Workspace from '../models/workspaceModel.js';
import { enrichHabit } from './habitController.js';
import { purgeExpiredCompletedTasks } from './taskController.js';
import { getTodayDateKey, isValidDateKey } from '../utils/workspaceHelpers.js';

const shiftDateKey = (dateKey, deltaDays) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return getTodayDateKey(dt);
};

// @desc    Get aggregated real-time dashboard overview for the workspace
// @route   GET /api/dashboard
// @access  Private (Workspace member)
export const getDashboardData = async (req, res, next) => {
  try {
    await purgeExpiredCompletedTasks(req.workspaceId, req.query.dateKey);

    const todayKey = isValidDateKey(req.query.dateKey)
      ? req.query.dateKey
      : getTodayDateKey();

    const startOfToday = new Date(`${todayKey}T00:00:00.000Z`);
    const endOfToday = new Date(`${todayKey}T23:59:59.999Z`);

    const userIdStr = req.user._id.toString();
    const partnerId = req.workspace.members.find(
      (id) => !id.equals(req.user._id)
    );
    const partnerIdStr = partnerId ? partnerId.toString() : null;

    const [tasks, upcomingEvents, goals, habits, habitLogs, activities] =
      await Promise.all([
        Task.find({ workspaceId: req.workspaceId })
          .populate('createdBy assignedTo completedBy', 'name email avatar')
          .sort({ createdAt: -1 }).lean(),
        Event.find({
          workspaceId: req.workspaceId,
          endDate: { $gte: startOfToday },
        })
          .populate('participants createdBy', 'name email avatar')
          .sort({ startDate: 1 })
          .limit(5).lean(),
        Goal.find({ workspaceId: req.workspaceId })
          .populate('assignedTo', 'name email avatar')
          .sort({ status: 1, targetDate: 1, createdAt: -1 }).lean(),
        Habit.find({ workspaceId: req.workspaceId })
          .populate('assignedTo', 'name email avatar')
          .sort({ createdAt: -1 }).lean(),
        HabitLog.find({ workspaceId: req.workspaceId }).lean(),
        Activity.find({ workspaceId: req.workspaceId })
          .select('entityType message createdAt')
          .sort({ createdAt: -1 })
          .limit(6).lean(),
      ]);

    let completedTasksCount = 0;
    let pendingTasksCount = 0;
    let overdueTasksCount = 0;
    let myTasksCount = 0;
    let partnerTasksCount = 0;
    let sharedTasksCount = 0;

    const todaysTasks = [];
    const myTasksPreview = [];
    const partnerTasksPreview = [];
    const sharedTasksPreview = [];

    for (const task of tasks) {
      const assignees = (task.assignedTo || []).map((m) => m._id.toString());
      const assignedToMe = assignees.includes(userIdStr);
      const assignedToPartner = partnerIdStr && assignees.includes(partnerIdStr);
      const isShared = assignedToMe && assignedToPartner;
      const isCompleted = task.status === 'Completed';

      if (isCompleted) {
        completedTasksCount += 1;
      } else {
        pendingTasksCount += 1;
      }

      const dueKey = task.dueDate
        ? new Date(task.dueDate).toISOString().slice(0, 10)
        : null;
      const isOverdue = Boolean(dueKey && dueKey < todayKey && !isCompleted);
      const isDueToday = Boolean(dueKey && dueKey === todayKey);

      if (isOverdue) overdueTasksCount += 1;

      if (isDueToday || isOverdue) {
        if (!isCompleted && todaysTasks.length < 6) todaysTasks.push(task);
      }

      if (isShared) {
        sharedTasksCount += 1;
        if (!isCompleted && sharedTasksPreview.length < 4) {
          sharedTasksPreview.push(task);
        }
      } else if (assignedToMe) {
        myTasksCount += 1;
        if (!isCompleted && myTasksPreview.length < 4) {
          myTasksPreview.push(task);
        }
      } else if (assignedToPartner) {
        partnerTasksCount += 1;
        if (!isCompleted && partnerTasksPreview.length < 4) {
          partnerTasksPreview.push(task);
        }
      }
    }

    const todayOverview =
      todaysTasks.length > 0
        ? todaysTasks
        : tasks.filter((t) => t.status !== 'Completed').slice(0, 5);

    const totalGoals = goals.length;
    const activeGoalsCount = goals.filter((g) => g.status === 'Active').length;
    const completedGoalsCount = goals.filter(
      (g) => g.status === 'Completed'
    ).length;
    const averageGoalProgress =
      totalGoals > 0
        ? Math.round(
            goals.reduce((sum, g) => sum + (g.progress || 0), 0) / totalGoals
          )
        : 0;

    const logsByHabit = new Map();
    for (const log of habitLogs) {
      const hid = log.habitId.toString();
      if (!logsByHabit.has(hid)) logsByHabit.set(hid, []);
      logsByHabit.get(hid).push(log);
    }

    const enrichedHabits = habits.map((h) =>
      enrichHabit(
        h,
        logsByHabit.get(h._id.toString()) || [],
        req.user._id,
        todayKey
      )
    );

    const myHabits = enrichedHabits.filter((h) => h.isAssignedToMe);
    const habitsCompletedToday = myHabits.filter(
      (h) => h.checkedInToday
    ).length;

    const recentActivity = activities.map((act) => ({
      id: act._id,
      type: act.entityType,
      text: act.message,
      timestamp: act.createdAt,
    }));

    return res.status(200).json({
      success: true,
      todayKey,
      taskStats: {
        total: tasks.length,
        completed: completedTasksCount,
        pending: pendingTasksCount,
        overdue: overdueTasksCount,
        mine: myTasksCount,
        partner: partnerTasksCount,
        shared: sharedTasksCount,
      },
      todayOverview,
      myTasksPreview,
      partnerTasksPreview,
      sharedTasksPreview,
      upcomingEvents,
      goalSummary: {
        total: totalGoals,
        active: activeGoalsCount,
        completed: completedGoalsCount,
        averageProgress: averageGoalProgress,
        items: goals.slice(0, 4),
      },
      habitSummary: {
        total: enrichedHabits.length,
        myTotal: myHabits.length,
        completedToday: habitsCompletedToday,
        items: enrichedHabits.slice(0, 5),
      },
      recentActivity,
      todayEnd: endOfToday,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get collaborative weekly productivity report for the workspace
// @route   GET /api/dashboard/weekly-report
// @access  Private (Workspace member)
export const getWeeklyReport = async (req, res, next) => {
  try {
    await purgeExpiredCompletedTasks(req.workspaceId, req.query.dateKey);

    const todayKey = isValidDateKey(req.query.dateKey)
      ? req.query.dateKey
      : getTodayDateKey();

    const weekStartKey = shiftDateKey(todayKey, -6);
    const weekStartDate = new Date(`${weekStartKey}T00:00:00.000Z`);
    const weekEndDate = new Date(`${todayKey}T23:59:59.999Z`);

    const [workspace, tasks, goals, habits, habitLogs] = await Promise.all([
      Workspace.findById(req.workspaceId).populate('members', 'name email avatar'),
      Task.find({ workspaceId: req.workspaceId })
        .populate('completedBy assignedTo', 'name email avatar')
        .lean(),
      Goal.find({ workspaceId: req.workspaceId }).lean(),
      Habit.find({ workspaceId: req.workspaceId }).lean(),
      HabitLog.find({
        workspaceId: req.workspaceId,
        dateKey: { $gte: weekStartKey, $lte: todayKey },
      }).lean(),
    ]);

    const members = workspace?.members || [];
    const memberCompletionMap = new Map(
      members.map((m) => [
        m._id.toString(),
        {
          userId: m._id.toString(),
          name: m.name.split(' ')[0],
          fullName: m.name,
          completedThisWeek: 0,
          completedTotal: 0,
        },
      ])
    );

    let totalTasksCompleted = 0;
    let weeklyTasksCompleted = 0;
    let pendingTasks = 0;
    let overdueTasks = 0;

    const dailyMap = new Map();
    for (let i = 6; i >= 0; i -= 1) {
      const key = shiftDateKey(todayKey, -i);
      const dt = new Date(`${key}T12:00:00.000Z`);
      const label = dt.toLocaleDateString('en-US', {
        weekday: 'short',
        timeZone: 'UTC',
      });
      dailyMap.set(key, {
        dateKey: key,
        day: label,
        tasksCompleted: 0,
        habitCheckIns: 0,
      });
    }

    for (const task of tasks) {
      if (task.status === 'Completed') {
        totalTasksCompleted += 1;
        const completedAt = task.completedAt || task.updatedAt;
        const completedKey = completedAt
          ? new Date(completedAt).toISOString().slice(0, 10)
          : null;

        const actorId = (
          task.completedBy?._id ||
          task.completedBy ||
          task.assignedTo?.[0]?._id ||
          task.assignedTo?.[0] ||
          ''
        ).toString();

        if (memberCompletionMap.has(actorId)) {
          memberCompletionMap.get(actorId).completedTotal += 1;
        }

        if (
          completedAt &&
          new Date(completedAt) >= weekStartDate &&
          new Date(completedAt) <= weekEndDate
        ) {
          weeklyTasksCompleted += 1;
          if (memberCompletionMap.has(actorId)) {
            memberCompletionMap.get(actorId).completedThisWeek += 1;
          }
          if (completedKey && dailyMap.has(completedKey)) {
            dailyMap.get(completedKey).tasksCompleted += 1;
          }
        }
      } else {
        pendingTasks += 1;
        if (task.dueDate) {
          const dueKey = new Date(task.dueDate).toISOString().slice(0, 10);
          if (dueKey < todayKey) {
            overdueTasks += 1;
          }
        }
      }
    }

    for (const log of habitLogs) {
      if (dailyMap.has(log.dateKey)) {
        dailyMap.get(log.dateKey).habitCheckIns += 1;
      }
    }

    // Habit completion rate over the 7-day period
    let expectedCheckIns = 0;
    for (const habit of habits) {
      const assigneeCount = Math.max(1, (habit.assignedTo || []).length);
      const expectedPerUser =
        habit.frequency === 'Daily' ? 7 : habit.targetDaysPerWeek || 1;
      expectedCheckIns += expectedPerUser * assigneeCount;
    }

    const habitCompletionRate =
      expectedCheckIns > 0
        ? Math.min(
            100,
            Math.round((habitLogs.length / expectedCheckIns) * 100)
          )
        : 0;

    // Goals progress
    const totalGoals = goals.length;
    const completedGoals = goals.filter((g) => g.status === 'Completed').length;
    const averageGoalProgress =
      totalGoals > 0
        ? Math.round(
            goals.reduce((sum, g) => sum + (g.progress || 0), 0) / totalGoals
          )
        : 0;

    return res.status(200).json({
      success: true,
      period: { start: weekStartKey, end: todayKey },
      summary: {
        weeklyTasksCompleted,
        totalTasksCompleted,
        pendingTasks,
        overdueTasks,
        goalsAverageProgress: averageGoalProgress,
        completedGoals,
        totalGoals,
        habitCompletionRate,
        weeklyHabitCheckIns: habitLogs.length,
      },
      tasksByMember: Array.from(memberCompletionMap.values()),
      dailyTrend: Array.from(dailyMap.values()),
      goalBreakdown: goals.slice(0, 6).map((g) => ({
        title: g.title.length > 22 ? `${g.title.slice(0, 20)}…` : g.title,
        progress: g.progress || 0,
        status: g.status,
      })),
    });
  } catch (error) {
    next(error);
  }
};
