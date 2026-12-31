import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Activity as ActivityIcon,
  CalendarDays,
  Check,
  CheckCircle2,
  CheckSquare,
  Circle,
  Copy,
  Flame,
  Link2,
  MapPin,
  Plus,
  RefreshCw,
  Target,
  UserPlus,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Avatar from '../components/Avatar';
import TaskModal from '../components/TaskModal';
import RelationshipTimeline from '../components/RelationshipTimeline';
import { SkeletonBlock } from '../components/LoadingSkeleton';
import { useAuth } from '../hooks/useAuth';
import { useWorkspace } from '../context/WorkspaceContext';
import { DashboardAPI } from '../services/DashboardAPI';
import { TaskAPI } from '../services/TaskAPI';
import { HabitAPI } from '../services/HabitAPI';
import { getErrorMessage } from '../services/AxiosConfig';
import {
  formatFullDate,
  formatRelativeTime,
  formatShortDate,
  formatTaskDueDate,
  getTimeGreeting,
  isTaskOverdue,
} from '../utils/dateUtils';

export default function Dashboard() {
  const { user } = useAuth();
  const { workspace, partner, socket, generateInvite } = useWorkspace();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [taskPreviewTab, setTaskPreviewTab] = useState('today');

  const [quickTaskOpen, setQuickTaskOpen] = useState(false);
  const [savingTask, setSavingTask] = useState(false);
  const [pendingTasks, setPendingTasks] = useState({});
  const pendingIds = useRef(new Set());
  const refreshTimer = useRef(null);

  const [copiedType, setCopiedType] = useState('');
  const [regenerating, setRegenerating] = useState(false);

  const todayKey = format(new Date(), 'yyyy-MM-dd');

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await DashboardAPI.getOverview(todayKey);
      setData(res);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load dashboard'));
    } finally {
      setLoading(false);
    }
  }, [todayKey]);

  const scheduleRefresh = useCallback(() => {
    clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(fetchDashboard, 200);
  }, [fetchDashboard]);

  useEffect(() => {
    fetchDashboard();
    return () => clearTimeout(refreshTimer.current);
  }, [fetchDashboard]);

  useEffect(() => {
    if (!socket) return undefined;
    const sync = () => scheduleRefresh();
    const events = [
      'task:created',
      'task:updated',
      'task:deleted',
      'event:created',
      'event:updated',
      'event:deleted',
      'goal:created',
      'goal:updated',
      'goal:deleted',
      'habit:created',
      'habit:updated',
      'habit:deleted',
    ];
    events.forEach((ev) => socket.on(ev, sync));
    return () => {
      events.forEach((ev) => socket.off(ev, sync));
    };
  }, [socket, scheduleRefresh]);

  const greetingNames = partner
    ? `${user?.name?.split(' ')[0]} & ${partner.name.split(' ')[0]}`
    : user?.name?.split(' ')[0] || 'there';

  const inviteLink = workspace?.inviteCode
    ? `${window.location.origin}/register?invite=${workspace.inviteCode}`
    : '';

  const copyText = async (text, type) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      toast.success(
        type === 'code' ? 'Invitation code copied' : 'Invitation link copied'
      );
      setTimeout(() => setCopiedType(''), 2000);
    } catch {
      toast.error('Could not copy to clipboard');
    }
  };

  const handleRegenerateInvite = async () => {
    setRegenerating(true);
    try {
      await generateInvite();
      toast.success('Fresh invitation code generated');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not regenerate invite code'));
    } finally {
      setRegenerating(false);
    }
  };

  const handleQuickCreateTask = async (payload) => {
    setSavingTask(true);
    try {
      const created = await TaskAPI.createTask(payload);
      if (created.repeatWarning) toast.error(created.repeatWarning);
      else toast.success('Task added');
      setQuickTaskOpen(false);
      scheduleRefresh();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not create task'));
    } finally {
      setSavingTask(false);
    }
  };

  const handleToggleTask = async (task) => {
    if (pendingIds.current.has(task._id)) return;
    const status = task.status === 'Completed' ? 'Pending' : 'Completed';
    pendingIds.current.add(task._id);
    setPendingTasks((prev) => ({ ...prev, [task._id]: status }));
    try {
      const result = await TaskAPI.updateTask(task._id, { status });
      const updated = result.task;
      // Apply the authoritative response to visible previews immediately.
      setData((prev) => {
        if (!prev || !updated) return prev;
        const next = { ...prev };
        for (const key of ['todayOverview', 'myTasksPreview', 'partnerTasksPreview', 'sharedTasksPreview']) {
          next[key] = (prev[key] || []).map((item) => item._id === updated._id ? updated : item);
        }
        return next;
      });
      scheduleRefresh();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update task'));
      if (!err.response) scheduleRefresh();
    } finally {
      pendingIds.current.delete(task._id);
      setPendingTasks((prev) => { const next = { ...prev }; delete next[task._id]; return next; });
    }
  };

  const handleHabitCheckIn = async (habit) => {
    try {
      if (habit.checkedInToday) {
        await HabitAPI.undoCheckIn(habit._id, todayKey);
        toast.success('Check-in removed');
      } else {
        await HabitAPI.checkIn(habit._id, todayKey);
        toast.success('Habit checked in!');
      }
      scheduleRefresh();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update habit'));
    }
  };

  const activeTaskList = (() => {
    if (!data) return [];
    if (taskPreviewTab === 'mine') return data.myTasksPreview || [];
    if (taskPreviewTab === 'partner') return data.partnerTasksPreview || [];
    if (taskPreviewTab === 'shared') return data.sharedTasksPreview || [];
    return data.todayOverview || [];
  })();

  const taskStats = data?.taskStats || {
    total: 0,
    completed: 0,
    pending: 0,
    overdue: 0,
    mine: 0,
    partner: 0,
    shared: 0,
  };

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Add Header */}
      <section className="card-base p-6 sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">
              {formatFullDate()}
            </p>
            <h2 className="mt-2 font-serif text-3xl sm:text-4xl text-ink">
              {getTimeGreeting()}, {greetingNames}
            </h2>
            <p className="mt-2 max-w-xl text-sm text-muted">
              {workspace?.description ||
                'Here is a calm look at today’s tasks, upcoming plans, goals, and habits.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 rounded-2xl border border-sand bg-linen/70 px-4 py-2.5">
              <div className="flex -space-x-2">
                <Avatar name={user?.name} src={user?.avatar} size="sm" />
                {partner ? (
                  <Avatar
                    name={partner.name}
                    src={partner.avatar}
                    size="sm"
                    tone="blush"
                  />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full border border-dashed border-taupe bg-surface text-[10px] font-medium text-muted">
                    +1
                  </div>
                )}
              </div>
              <div className="text-xs">
                <p className="font-medium text-ink">
                  {workspace?.name || 'Workspace'}
                </p>
                <p className="text-muted">
                  {partner ? 'Both active' : '1 of 2 members'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setQuickTaskOpen(true)}
              className="btn-primary"
            >
              <Plus className="h-4 w-4" />
              Quick add task
            </button>
          </div>
        </div>
      </section>

      <RelationshipTimeline />

      {/* Partner invite banner if only 1 member */}
      {!partner && (
        <section className="card-base border-taupe/40 p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-taupe-dark">
                <UserPlus className="h-3.5 w-3.5" />
                Invite your partner
              </div>
              <p className="mt-1 text-sm text-muted">
                Share this single-use code so your partner can join{' '}
                <strong className="text-ink">{workspace?.name}</strong>.
                {workspace?.inviteCodeExpiresAt &&
                  ` Expires ${formatShortDate(workspace.inviteCodeExpiresAt)}.`}
              </p>
            </div>

            {workspace?.inviteCode ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-xl border border-sand bg-linen px-3.5 py-2 font-mono text-sm font-semibold tracking-[0.16em] text-ink">
                  {workspace.inviteCode}
                </span>
                <button
                  type="button"
                  onClick={() => copyText(workspace.inviteCode, 'code')}
                  className="btn-secondary px-3.5 py-2 text-xs"
                >
                  {copiedType === 'code' ? (
                    <Check className="h-3.5 w-3.5 text-taupe-dark" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  Copy code
                </button>
                <button
                  type="button"
                  onClick={() => copyText(inviteLink, 'link')}
                  className="btn-primary px-3.5 py-2 text-xs"
                >
                  {copiedType === 'link' ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5" />
                  )}
                  Copy link
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleRegenerateInvite}
                disabled={regenerating}
                className="btn-primary text-xs"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${regenerating ? 'animate-spin' : ''}`}
                />
                Generate code
              </button>
            )}
          </div>
        </section>
      )}

      {loading ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <SkeletonBlock className="h-24 rounded-2xl" />
            <SkeletonBlock className="h-24 rounded-2xl" />
            <SkeletonBlock className="h-24 rounded-2xl" />
            <SkeletonBlock className="h-24 rounded-2xl" />
            <SkeletonBlock className="h-24 rounded-2xl col-span-2 lg:col-span-1" />
          </div>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <SkeletonBlock className="h-72 rounded-2xl" />
            <SkeletonBlock className="h-72 rounded-2xl" />
          </div>
        </div>
      ) : (
        <>
          {/* Task Counts Strip */}
          <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
            <Link to="/tasks" className="card-interactive p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
                Pending Tasks
              </p>
              <p className="mt-2 font-serif text-3xl text-ink">
                {taskStats.pending}
              </p>
              <p className="mt-1 text-xs text-muted">
                {taskStats.overdue > 0
                  ? `${taskStats.overdue} overdue`
                  : 'All on track'}
              </p>
            </Link>

            <Link to="/tasks" className="card-interactive p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
                Completed Tasks
              </p>
              <p className="mt-2 font-serif text-3xl text-ink">
                {taskStats.completed}
              </p>
              <p className="mt-1 text-xs text-muted">
                of {taskStats.total} total
              </p>
            </Link>

            <div className="card-base p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
                My Tasks
              </p>
              <p className="mt-2 font-serif text-3xl text-ink">
                {taskStats.mine}
              </p>
              <p className="mt-1 text-xs text-muted">Assigned to you</p>
            </div>

            <div className="card-base p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
                Partner&apos;s Tasks
              </p>
              <p className="mt-2 font-serif text-3xl text-ink">
                {taskStats.partner}
              </p>
              <p className="mt-1 text-xs text-muted">
                {partner ? partner.name.split(' ')[0] : 'Partner'}
              </p>
            </div>

            <div className="card-base col-span-2 sm:col-span-1 p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
                Shared Tasks
              </p>
              <p className="mt-2 font-serif text-3xl text-ink">
                {taskStats.shared}
              </p>
              <p className="mt-1 text-xs text-muted">Assigned to both</p>
            </div>
          </section>

          {/* Main 2-column grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Tasks Overview (spans 2 columns) */}
            <section className="card-base p-5 sm:p-6 lg:col-span-2">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-sand/70 pb-4">
                <div className="flex items-center gap-2">
                  <CheckSquare className="h-4 w-4 text-taupe-dark" />
                  <h3 className="font-serif text-xl text-ink">
                    Tasks Overview
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { key: 'today', label: "Today's Overview" },
                    { key: 'mine', label: 'My Tasks' },
                    {
                      key: 'partner',
                      label: partner
                        ? `${partner.name.split(' ')[0]}'s`
                        : "Partner's",
                    },
                    { key: 'shared', label: 'Shared' },
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setTaskPreviewTab(tab.key)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                        taskPreviewTab === tab.key
                          ? 'bg-taupe-light text-ink'
                          : 'text-muted hover:bg-linen hover:text-ink'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {activeTaskList.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="font-serif text-lg text-ink">
                    No open tasks here
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Add a quick task or browse the full task board.
                  </p>
                  <button
                    type="button"
                    onClick={() => setQuickTaskOpen(true)}
                    className="btn-secondary mt-4 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add task
                  </button>
                </div>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {activeTaskList.map((task) => {
                    const completed = (pendingTasks[task._id] || task.status) === 'Completed';
                    const overdue = isTaskOverdue(task);
                    const assignees = task.assignedTo || [];
                    const canComplete =
                      assignees.length === 0 ||
                      assignees.some(
                        (m) => (typeof m === 'string' ? m : m._id) === user?._id
                      );
                    return (
                      <div
                        key={task._id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-sand bg-linen/50 px-3.5 py-2.5 hover:border-taupe/50 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            type="button"
                            disabled={!canComplete || Boolean(pendingTasks[task._id])}
                            onClick={() => handleToggleTask(task)}
                            title={
                              canComplete
                                ? 'Toggle task completion'
                                : 'Only the assigned partner can mark this task as completed'
                            }
                            aria-label="Toggle task completion"
                            className={`shrink-0 transition-colors ${
                              canComplete
                                ? 'text-taupe-dark hover:text-ink'
                                : 'text-muted/40 cursor-not-allowed'
                            }`}
                          >
                            {completed ? (
                              <CheckCircle2 className="h-4 w-4" />
                            ) : (
                              <Circle className="h-4 w-4 text-muted" />
                            )}
                          </button>
                          <div className="min-w-0">
                            <p
                              className={`truncate text-sm font-medium ${
                                completed
                                  ? 'line-through text-muted'
                                  : 'text-ink'
                              }`}
                            >
                              {task.title}
                            </p>
                            <div className="flex items-center gap-2 text-[11px] text-muted">
                              <span>{task.category}</span>
                              {task.dueDate && (
                                <span
                                  className={
                                    overdue ? 'text-blush-dark font-medium' : ''
                                  }
                                >
                                  · {overdue ? 'Overdue: ' : 'Due '}
                                  {formatTaskDueDate(task.dueDate)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="badge-soft border border-sand bg-surface text-[11px] text-muted">
                            {task.priority}
                          </span>
                          <div className="flex -space-x-1.5">
                            {(task.assignedTo || []).map((m, idx) => (
                              <Avatar
                                key={m._id}
                                name={m.name}
                                src={m.avatar}
                                size="xs"
                                tone={idx === 1 ? 'blush' : 'taupe'}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-4 flex justify-end border-t border-sand/60 pt-3">
                <Link
                  to="/tasks"
                  className="text-xs font-medium text-taupe-dark hover:underline"
                >
                  View all tasks →
                </Link>
              </div>
            </section>

            {/* Upcoming Events */}
            <section className="card-base p-5 sm:p-6">
              <div className="flex items-center justify-between border-b border-sand/70 pb-4">
                <div className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-taupe-dark" />
                  <h3 className="font-serif text-xl text-ink">
                    Upcoming Events
                  </h3>
                </div>
                <Link
                  to="/calendar"
                  className="text-xs font-medium text-taupe-dark hover:underline"
                >
                  Calendar
                </Link>
              </div>

              {(data?.upcomingEvents || []).length === 0 ? (
                <div className="py-10 text-center">
                  <p className="font-serif text-lg text-ink">
                    No upcoming events
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Plan a date night, trip, or appointment together.
                  </p>
                  <Link to="/calendar" className="btn-secondary mt-4 text-xs">
                    Open calendar
                  </Link>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {data.upcomingEvents.map((ev) => (
                    <Link
                      key={ev._id}
                      to="/calendar"
                      className="block rounded-xl border border-sand bg-linen/50 p-3 hover:border-taupe/50 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`badge-soft border text-[11px] ${
                            ev.category === 'Date'
                              ? 'border-blush/50 bg-blush-light text-ink'
                              : 'border-sand bg-surface text-muted'
                          }`}
                        >
                          {ev.category}
                        </span>
                        <span className="text-[11px] text-muted">
                          {format(new Date(ev.startDate), 'MMM d, h:mm a')}
                        </span>
                      </div>
                      <p className="mt-1.5 font-medium text-sm text-ink truncate">
                        {ev.title}
                      </p>
                      {ev.location && (
                        <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted">
                          <MapPin className="h-3 w-3" />
                          {ev.location}
                        </p>
                      )}
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Bottom 3-column grid: Goals, Habits, Recent Activity */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Goal Progress */}
            <section className="card-base p-5 sm:p-6">
              <div className="flex items-center justify-between border-b border-sand/70 pb-4">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-taupe-dark" />
                  <h3 className="font-serif text-xl text-ink">Goal Progress</h3>
                </div>
                <Link
                  to="/goals"
                  className="text-xs font-medium text-taupe-dark hover:underline"
                >
                  All goals
                </Link>
              </div>

              {(data?.goalSummary?.items || []).length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm text-muted">No goals created yet.</p>
                  <Link to="/goals" className="btn-secondary mt-3 text-xs">
                    Add a goal
                  </Link>
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  <div className="rounded-xl border border-sand bg-linen/70 p-3">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-muted">
                        Average across {data.goalSummary.total} goals
                      </span>
                      <span className="font-semibold text-ink">
                        {data.goalSummary.averageProgress}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface border border-sand">
                      <div
                        className="h-full rounded-full bg-taupe"
                        style={{
                          width: `${data.goalSummary.averageProgress}%`,
                        }}
                      />
                    </div>
                  </div>

                  {data.goalSummary.items.map((goal) => (
                    <div key={goal._id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-medium text-ink">
                          {goal.title}
                        </span>
                        <span className="text-muted shrink-0">
                          {goal.progress}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-linen">
                        <div
                          className="h-full rounded-full bg-blush-dark"
                          style={{ width: `${goal.progress}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Habit Summary */}
            <section className="card-base p-5 sm:p-6">
              <div className="flex items-center justify-between border-b border-sand/70 pb-4">
                <div className="flex items-center gap-2">
                  <Flame className="h-4 w-4 text-blush-dark" />
                  <h3 className="font-serif text-xl text-ink">
                    Habit Check-ins
                  </h3>
                </div>
                <Link
                  to="/habits"
                  className="text-xs font-medium text-taupe-dark hover:underline"
                >
                  All habits
                </Link>
              </div>

              {(data?.habitSummary?.items || []).length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm text-muted">No habits tracked yet.</p>
                  <Link to="/habits" className="btn-secondary mt-3 text-xs">
                    Add a habit
                  </Link>
                </div>
              ) : (
                <div className="mt-4 space-y-2.5">
                  <p className="text-xs text-muted">
                    Today: {data.habitSummary.completedToday} of{' '}
                    {data.habitSummary.myTotal} completed
                  </p>
                  {data.habitSummary.items.map((habit) => (
                    <div
                      key={habit._id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-sand bg-linen/50 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">
                          {habit.title}
                        </p>
                        <p className="text-[11px] text-muted">
                          {habit.frequency} · {habit.myStreak} streak
                        </p>
                      </div>
                      {habit.isAssignedToMe && (
                        <button
                          type="button"
                          onClick={() => handleHabitCheckIn(habit)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors shrink-0 ${
                            habit.checkedInToday
                              ? 'border-taupe bg-taupe text-white'
                              : 'border-sand bg-surface text-ink hover:border-taupe'
                          }`}
                        >
                          {habit.checkedInToday ? 'Done' : 'Check in'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Recent Activity */}
            <section className="card-base p-5 sm:p-6">
              <div className="flex items-center justify-between border-b border-sand/70 pb-4">
                <div className="flex items-center gap-2">
                  <ActivityIcon className="h-4 w-4 text-taupe-dark" />
                  <h3 className="font-serif text-xl text-ink">
                    Recent Activity
                  </h3>
                </div>
                <Link
                  to="/activity"
                  className="text-xs font-medium text-taupe-dark hover:underline"
                >
                  Timeline
                </Link>
              </div>

              {(data?.recentActivity || []).length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm text-muted">
                    Updates will appear here as you create tasks, events, and
                    goals.
                  </p>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {data.recentActivity.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-3 border-b border-sand/50 pb-2.5 last:border-none last:pb-0"
                    >
                      <p className="text-xs leading-relaxed text-ink">
                        {item.text}
                      </p>
                      <span className="shrink-0 text-[11px] text-muted">
                        {formatRelativeTime(item.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}

      <TaskModal
        isOpen={quickTaskOpen}
        task={null}
        user={user}
        partner={partner}
        saving={savingTask}
        onClose={() => setQuickTaskOpen(false)}
        onSave={handleQuickCreateTask}
      />
    </div>
  );
}
