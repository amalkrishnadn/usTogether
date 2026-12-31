import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import {
  Activity as ActivityIcon,
  BarChart3,
  CalendarDays,
  CheckSquare,
  Compass,
  Flame,
  Gift,
  Heart,
  Wallet,
  ShoppingCart,
  Camera,
  Smile,
  StickyNote,
  Target,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import toast from 'react-hot-toast';
import Avatar from '../components/Avatar';
import EmptyState from '../components/EmptyState';
import { SkeletonBlock } from '../components/LoadingSkeleton';
import { useWorkspace } from '../context/WorkspaceContext';
import { ActivityAPI } from '../services/ActivityAPI';
import { DashboardAPI } from '../services/DashboardAPI';
import { getErrorMessage } from '../services/AxiosConfig';
import { formatRelativeTime } from '../utils/dateUtils';

const ENTITY_FILTERS = [
  { key: 'All', label: 'All' },
  { key: 'task', label: 'Tasks' },
  { key: 'event', label: 'Events' },
  { key: 'goal', label: 'Goals' },
  { key: 'habit', label: 'Habits' },
  { key: 'note', label: 'Notes' },
  { key: 'bucket', label: 'Bucket List' },
  { key: 'wishlist', label: 'Wishlist' },
  { key: 'workspace', label: 'Workspace' },
  { key: 'checkin', label: 'Check-ins' },
  { key: 'memory', label: 'Memories' },
  { key: 'finance', label: 'Budget & savings' },
  { key: 'shopping', label: 'Shopping' },
];

const ENTITY_ICONS = {
  task: CheckSquare,
  event: CalendarDays,
  goal: Target,
  habit: Flame,
  note: StickyNote,
  bucket: Compass,
  wishlist: Gift,
  workspace: Heart,
  checkin: Smile,
  memory: Camera,
  finance: Wallet,
  shopping: ShoppingCart,
};

export default function Activity() {
  const { socket } = useWorkspace();

  const [activeTab, setActiveTab] = useState('timeline');
  const [entityFilter, setEntityFilter] = useState('All');
  const [activities, setActivities] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [loadingFeed, setLoadingFeed] = useState(true);

  const [report, setReport] = useState(null);
  const [loadingReport, setLoadingReport] = useState(true);

  const todayKey = format(new Date(), 'yyyy-MM-dd');

  const fetchActivities = useCallback(
    async (pageNum = 1, append = false) => {
      try {
        const data = await ActivityAPI.getActivities({
          entityType: entityFilter,
          page: pageNum,
          limit: 30,
        });
        setActivities((prev) =>
          append ? [...prev, ...(data.activities || [])] : data.activities || []
        );
        setHasMore(Boolean(data.pagination?.hasMore));
        setPage(pageNum);
      } catch (err) {
        toast.error(getErrorMessage(err, 'Could not load activity timeline'));
      } finally {
        setLoadingFeed(false);
      }
    },
    [entityFilter]
  );

  const fetchReport = useCallback(async () => {
    try {
      const data = await DashboardAPI.getWeeklyReport(todayKey);
      setReport(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load weekly report'));
    } finally {
      setLoadingReport(false);
    }
  }, [todayKey]);

  useEffect(() => {
    setLoadingFeed(true);
    fetchActivities(1, false);
  }, [fetchActivities]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  useEffect(() => {
    if (!socket) return undefined;

    const handleNewActivity = (act) => {
      if (entityFilter === 'All' || act.entityType === entityFilter) {
        setActivities((prev) => [act, ...prev]);
      }
      fetchReport();
    };

    socket.on('activity:created', handleNewActivity);
    return () => {
      socket.off('activity:created', handleNewActivity);
    };
  }, [socket, entityFilter, fetchReport]);

  const summary = report?.summary || {
    weeklyTasksCompleted: 0,
    totalTasksCompleted: 0,
    pendingTasks: 0,
    overdueTasks: 0,
    goalsAverageProgress: 0,
    completedGoals: 0,
    totalGoals: 0,
    habitCompletionRate: 0,
    weeklyHabitCheckIns: 0,
  };

  return (
    <div className="space-y-6">
      {/* Header & Section Tabs */}
      <section className="card-base p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl text-ink">
              Activity & Weekly Overview
            </h2>
            <p className="mt-1 text-sm text-muted">
              Real-time workspace updates and your shared rhythm over the last 7
              days.
            </p>
          </div>

          <div className="inline-flex rounded-2xl border border-sand bg-linen p-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab('timeline')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-medium transition-all ${
                activeTab === 'timeline'
                  ? 'bg-surface text-ink shadow-soft'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <ActivityIcon className="h-4 w-4 text-taupe-dark" />
              Activity Timeline
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-medium transition-all ${
                activeTab === 'reports'
                  ? 'bg-surface text-ink shadow-soft'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <BarChart3 className="h-4 w-4 text-taupe-dark" />
              Weekly Reports
            </button>
          </div>
        </div>
      </section>

      {activeTab === 'timeline' ? (
        <div className="space-y-4">
          {/* Entity filter pills */}
          <div className="flex flex-wrap items-center gap-2">
            {ENTITY_FILTERS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setEntityFilter(item.key)}
                className={`rounded-xl border px-3.5 py-1.5 text-xs font-medium transition-all ${
                  entityFilter === item.key
                    ? 'border-taupe bg-taupe-light text-ink shadow-soft'
                    : 'border-sand bg-surface text-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {loadingFeed ? (
            <div className="space-y-3">
              <SkeletonBlock className="h-20 rounded-2xl" />
              <SkeletonBlock className="h-20 rounded-2xl" />
              <SkeletonBlock className="h-20 rounded-2xl" />
            </div>
          ) : activities.length === 0 ? (
            <EmptyState
              icon={ActivityIcon}
              title="No activity recorded yet"
              description="As you and your partner create tasks, schedule events, update goals, or check in habits, every milestone will appear here."
            />
          ) : (
            <section className="card-base divide-y divide-sand/70">
              {activities.map((act) => {
                const Icon = ENTITY_ICONS[act.entityType] || ActivityIcon;
                return (
                  <div
                    key={act._id}
                    className="flex items-start justify-between gap-4 px-5 py-4"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <Avatar
                        name={act.actor?.name}
                        src={act.actor?.avatar}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm text-ink leading-snug">
                          {act.message}
                        </p>
                        <div className="mt-1 flex items-center gap-2 text-xs text-muted">
                          <span className="inline-flex items-center gap-1 capitalize">
                            <Icon className="h-3 w-3 text-taupe-dark" />
                            {act.entityType}
                          </span>
                          <span>·</span>
                          <span>{formatRelativeTime(act.createdAt)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {hasMore && (
                <div className="flex justify-center p-4">
                  <button
                    type="button"
                    onClick={() => fetchActivities(page + 1, true)}
                    className="btn-secondary text-xs"
                  >
                    Load older activity
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
      ) : loadingReport ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <SkeletonBlock className="h-28 rounded-2xl" />
            <SkeletonBlock className="h-28 rounded-2xl" />
            <SkeletonBlock className="h-28 rounded-2xl" />
            <SkeletonBlock className="h-28 rounded-2xl" />
          </div>
          <SkeletonBlock className="h-80 rounded-2xl" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Collaborative Summary Metrics */}
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="card-base p-5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
                Completed This Week
              </p>
              <p className="mt-2 font-serif text-3xl text-ink">
                {summary.weeklyTasksCompleted}
              </p>
              <p className="mt-1 text-xs text-muted">
                {summary.totalTasksCompleted} total completed
              </p>
            </div>

            <div className="card-base p-5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
                Pending & Overdue
              </p>
              <p className="mt-2 font-serif text-3xl text-ink">
                {summary.pendingTasks}
              </p>
              <p className="mt-1 text-xs text-muted">
                {summary.overdueTasks} overdue right now
              </p>
            </div>

            <div className="card-base p-5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
                Goals Progress
              </p>
              <p className="mt-2 font-serif text-3xl text-ink">
                {summary.goalsAverageProgress}%
              </p>
              <p className="mt-1 text-xs text-muted">
                {summary.completedGoals} of {summary.totalGoals} completed
              </p>
            </div>

            <div className="card-base p-5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
                Habit Completion Rate
              </p>
              <p className="mt-2 font-serif text-3xl text-ink">
                {summary.habitCompletionRate}%
              </p>
              <p className="mt-1 text-xs text-muted">
                {summary.weeklyHabitCheckIns} check-ins this week
              </p>
            </div>
          </section>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* 7-day collaborative momentum */}
            <section className="card-base p-5 sm:p-6">
              <div className="mb-4">
                <h3 className="font-serif text-xl text-ink">
                  Weekly Momentum Together
                </h3>
                <p className="text-xs text-muted">
                  Daily completed tasks and habit check-ins over the past 7 days
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={report?.dailyTrend || []}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#E9E2D7"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="day"
                      tick={{ fill: '#858078', fontSize: 12 }}
                      axisLine={{ stroke: '#E9E2D7' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#858078', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E9E2D7',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar
                      dataKey="tasksCompleted"
                      name="Tasks Completed"
                      fill="#B69C7C"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="habitCheckIns"
                      name="Habit Check-ins"
                      fill="#D9A8AE"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Partner contributions (collaborative framing) */}
            <section className="card-base p-5 sm:p-6">
              <div className="mb-4">
                <h3 className="font-serif text-xl text-ink">
                  Shared Contributions
                </h3>
                <p className="text-xs text-muted">
                  Tasks completed together across your workspace
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={report?.tasksByMember || []}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#E9E2D7"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: '#858078', fontSize: 12 }}
                      axisLine={{ stroke: '#E9E2D7' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#858078', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E9E2D7',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar
                      dataKey="completedThisWeek"
                      name="This Week"
                      fill="#B69C7C"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="completedTotal"
                      name="All Time"
                      fill="#D9A8AE"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Goals progress chart */}
          {(report?.goalBreakdown || []).length > 0 && (
            <section className="card-base p-5 sm:p-6">
              <div className="mb-4">
                <h3 className="font-serif text-xl text-ink">
                  Goals Progress Snapshot
                </h3>
                <p className="text-xs text-muted">
                  Current completion percentages across your active and
                  completed goals
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={report.goalBreakdown}
                    layout="vertical"
                    margin={{ top: 5, right: 24, left: 20, bottom: 5 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#E9E2D7"
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      domain={[0, 100]}
                      tick={{ fill: '#858078', fontSize: 12 }}
                      unit="%"
                    />
                    <YAxis
                      type="category"
                      dataKey="title"
                      width={130}
                      tick={{ fill: '#34342F', fontSize: 12 }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E9E2D7',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="progress"
                      name="Progress (%)"
                      fill="#B69C7C"
                      radius={[0, 6, 6, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
