import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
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

import toast from 'react-hot-toast';
import Avatar from '../components/Avatar';
import EmptyState from '../components/EmptyState';
import { SkeletonBlock } from '../components/LoadingSkeleton';
import { useWorkspace } from '../context/WorkspaceContext';
import { ActivityAPI } from '../services/ActivityAPI';
import { DashboardAPI } from '../services/DashboardAPI';
import { getErrorMessage } from '../services/AxiosConfig';
import { formatRelativeTime } from '../utils/dateUtils';

const WeeklyReport = lazy(() => import('../components/WeeklyReport'));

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
  const feedRequest = useRef(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadingFeed, setLoadingFeed] = useState(true);

  const [report, setReport] = useState(null);
  const [loadingReport, setLoadingReport] = useState(true);
  const [reportError, setReportError] = useState(false);
  const reportRequest = useRef(0);

  const todayKey = format(new Date(), 'yyyy-MM-dd');

  const fetchActivities = useCallback(
    async (pageNum = 1, append = false) => {
      const request = ++feedRequest.current;
      if (append) setLoadingMore(true);
      try {
        const data = await ActivityAPI.getActivities({
          entityType: entityFilter,
          page: pageNum,
          limit: 30,
        });
        if (request !== feedRequest.current) return;
        setActivities(prev => {
          const combined = append ? [...prev, ...(data.activities || [])] : data.activities || [];
          return [...new Map(combined.map(item => [item._id, item])).values()];
        });
        setHasMore(Boolean(data.pagination?.hasMore));
        setPage(pageNum);
      } catch (err) {
        if (request === feedRequest.current) toast.error(getErrorMessage(err, 'Could not load activity timeline'));
      } finally {
        if (request === feedRequest.current) { setLoadingFeed(false); setLoadingMore(false); }
      }
    },
    [entityFilter]
  );

  const fetchReport = useCallback(async () => {
    const request = ++reportRequest.current;
    try {
      const data = await DashboardAPI.getWeeklyReport(todayKey);
      if (request !== reportRequest.current) return;
      setReport(data); setReportError(false);
    } catch (err) {
      if (request === reportRequest.current) { setReportError(true); toast.error(getErrorMessage(err, 'Could not load weekly report')); }
    } finally {
      if (request === reportRequest.current) setLoadingReport(false);
    }
  }, [todayKey]);

  useEffect(() => {
    setLoadingFeed(true);
    fetchActivities(1, false);
    return () => { feedRequest.current++; };
  }, [fetchActivities]);

  useEffect(() => {
    if (activeTab === 'reports') fetchReport();
    return () => { reportRequest.current++; };
  }, [activeTab, fetchReport]);

  useEffect(() => {
    if (!socket) return undefined;

    const handleNewActivity = (act) => {
      if (entityFilter === 'All' || act.entityType === entityFilter) {
        setActivities((prev) => [act, ...prev.filter(item => item._id !== act._id)]);
      }
      if (activeTab === 'reports') fetchReport();
    };

    socket.on('activity:created', handleNewActivity);
    return () => {
      socket.off('activity:created', handleNewActivity);
    };
  }, [socket, entityFilter, fetchReport, activeTab]);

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

          <div className="flex w-full sm:w-auto rounded-2xl border border-sand bg-linen p-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab('timeline')}
              className={`inline-flex flex-1 min-w-0 justify-center items-center gap-1.5 rounded-xl px-2 sm:px-4 py-2 text-xs sm:text-sm font-medium transition-all ${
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
              className={`inline-flex flex-1 min-w-0 justify-center items-center gap-1.5 rounded-xl px-2 sm:px-4 py-2 text-xs sm:text-sm font-medium transition-all ${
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
                    disabled={loadingMore}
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
      ) : reportError && !report ? (
        <section className="card-base p-5" role="alert"><p className="text-sm text-muted">Weekly reports could not load.</p><button className="btn-secondary mt-3" onClick={() => { setLoadingReport(true); setReportError(false); fetchReport(); }}>Try again</button></section>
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
        <Suspense fallback={<SkeletonBlock className="h-80 rounded-2xl" />}>
          <WeeklyReport report={report} summary={summary} />
        </Suspense>
      )}
    </div>
  );
}
