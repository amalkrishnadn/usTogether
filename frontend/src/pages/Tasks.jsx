import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckSquare,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Repeat2,
  Search,
} from 'lucide-react';
import toast from 'react-hot-toast';
import TaskCard from '../components/TaskCard';
import TaskModal from '../components/TaskModal';
import ConfirmModal from '../components/ConfirmModal';
import EmptyState from '../components/EmptyState';
import { SkeletonBlock } from '../components/LoadingSkeleton';
import { useAuth } from '../hooks/useAuth';
import { useWorkspace } from '../context/WorkspaceContext';
import { TaskAPI } from '../services/TaskAPI';
import { applyTaskChange, filterTasks, summarizeTasks, optimisticTask } from '../utils/taskCollection';
import { getErrorMessage } from '../services/AxiosConfig';
import { formatTaskDueDate } from '../utils/dateUtils';
import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from '../utils/constants';

const VIEW_TABS = [
  { key: 'all', label: 'All Tasks' },
  { key: 'mine', label: 'My Tasks' },
  { key: 'partner', label: "Partner's Tasks" },
];

export default function Tasks() {
  const { user } = useAuth();
  const { partner, socket } = useWorkspace();

  const [serverTasks, setServerTasks] = useState([]);
  const [repeatSeries, setRepeatSeries] = useState([]);
  const [stoppingSeries, setStoppingSeries] = useState(null);
  const [savingSeries, setSavingSeries] = useState(false);
  const [pending, setPending] = useState({});
  const pendingIds = useRef(new Set());
  const activeRead = useRef(null);
  const seriesRefreshPending = useRef(false);
  const socketRef = useRef(socket);
  socketRef.current = socket;
  const deletedIds = useRef(new Set());
  const [loading, setLoading] = useState(true);
  const [layoutMode, setLayoutMode] = useState('list');

  const [filters, setFilters] = useState({
    view: 'all',
    search: '',
    status: 'All',
    priority: 'All',
    category: 'All',
    assignedTo: 'All',
    sort: 'newest',
    overdue: false,
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [savingTask, setSavingTask] = useState(false);

  const [taskToDelete, setTaskToDelete] = useState(null);
  const [deletingTask, setDeletingTask] = useState(false);

  const applyChange = useCallback((task, deleted = false) => {
    if (!task?._id) return;
    if (deleted) deletedIds.current.add(task._id);
    else if (deletedIds.current.has(task._id)) return;
    activeRead.current?.changes.push([task, deleted]);
    setServerTasks((prev) => applyTaskChange(prev, task, deleted));
  }, []);

  const fetchTasks = useCallback(async () => {
    if (activeRead.current) return;
    const read = { changes: [] };
    activeRead.current = read;
    try {
      const data = await TaskAPI.getTasks();
      if (activeRead.current !== read) return;
      // Preserve changes received while a snapshot was in flight.
      setServerTasks(read.changes.reduce((list, [task, deleted]) => applyTaskChange(list, task, deleted), (data.tasks || []).filter((task) => !deletedIds.current.has(task._id))));
      setRepeatSeries(data.repeatSeries || []);
    } catch (err) {
      if (activeRead.current === read) toast.error(getErrorMessage(err, 'Could not load tasks'));
    } finally {
      if (activeRead.current === read) {
        activeRead.current = null;
        setLoading(false);
        if (seriesRefreshPending.current) { seriesRefreshPending.current = false; fetchTasks(); }
      }
    }
  }, []);

  useEffect(() => {
    fetchTasks();
    const refreshOnFocus = () => { if (document.visibilityState === 'visible') fetchTasks(); };
    window.addEventListener('focus', refreshOnFocus);
    document.addEventListener('visibilitychange', refreshOnFocus);
    // Fallback for networks that block the live connection.
    const timer = setInterval(() => { if (document.visibilityState === 'visible' && !socketRef.current?.connected) fetchTasks(); }, 60000);
    return () => {
      window.removeEventListener('focus', refreshOnFocus);
      document.removeEventListener('visibilitychange', refreshOnFocus);
      clearInterval(timer);
      activeRead.current = null;
    };
  }, [fetchTasks]);

  useEffect(() => {
    if (!socket) return undefined;
    const handleUpsert = (task) => applyChange(task);
    const handleDelete = (task) => applyChange(task, true);
    const refresh = () => fetchTasks();
    const refreshSeries = () => {
      if (activeRead.current) seriesRefreshPending.current = true;
      else fetchTasks();
    };
    socket.on('task:series-changed', refreshSeries);
    socket.on('task:created', handleUpsert);
    socket.on('task:updated', handleUpsert);
    socket.on('task:deleted', handleDelete);
    socket.on('connect', refresh);
    return () => {
      socket.off('task:series-changed', refreshSeries);
      socket.off('task:created', handleUpsert);
      socket.off('task:updated', handleUpsert);
      socket.off('task:deleted', handleDelete);
      socket.off('connect', refresh);
    };
  }, [socket, applyChange, fetchTasks]);

  const allTasks = useMemo(() => serverTasks.map((task) => pending[task._id] ? optimisticTask(task, pending[task._id], user) : task), [serverTasks, pending, user]);
  const tasks = useMemo(() => filterTasks(allTasks, filters, user?._id, partner?._id), [allTasks, filters, user?._id, partner?._id]);
  const summary = useMemo(() => summarizeTasks(allTasks), [allTasks]);

  const hasActiveFilters = useMemo(() => {
    return (
      filters.search.trim() !== '' ||
      filters.status !== 'All' ||
      filters.priority !== 'All' ||
      filters.category !== 'All' ||
      filters.assignedTo !== 'All' ||
      filters.overdue
    );
  }, [filters]);

  const resetFilters = () => {
    setFilters((prev) => ({
      ...prev,
      search: '',
      status: 'All',
      priority: 'All',
      category: 'All',
      assignedTo: 'All',
      overdue: false,
    }));
  };

  const openCreateModal = () => {
    setEditingTask(null);
    setModalOpen(true);
  };

  const openEditModal = (task) => {
    if (pendingIds.current.has(task._id)) return;
    setEditingTask(task);
    setModalOpen(true);
  };

  const handleSaveTask = async (payload) => {
    setSavingTask(true);
    try {
      if (editingTask?._id) {
        const data = await TaskAPI.updateTask(editingTask._id, payload);
        applyChange(data.task);
        if (data.repeatWarning) toast.error(data.repeatWarning); else toast.success('Task updated');
      } else {
        const data = await TaskAPI.createTask(payload);
        applyChange(data.task);
        if (data.repeatWarning) toast.error(data.repeatWarning); else toast.success('Task created');
      }
      if (payload.repeat !== 'none' || editingTask?.repeatSeriesId?.active) {
        if (activeRead.current) seriesRefreshPending.current = true;
        else fetchTasks();
      }
      setModalOpen(false);
      setEditingTask(null);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save task'));
      if (!err.response) fetchTasks();
    } finally {
      setSavingTask(false);
    }
  };

  const handleQuickUpdate = async (taskId, patch) => {
    if (pendingIds.current.has(taskId)) return;
    pendingIds.current.add(taskId);
    setPending((prev) => ({ ...prev, [taskId]: patch }));
    try {
      const data = await TaskAPI.updateTask(taskId, patch);
      applyChange(data.task);
      toast.success('Task updated');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update task'));
      if (!err.response) fetchTasks();
    } finally {
      pendingIds.current.delete(taskId);
      setPending((prev) => { const next = { ...prev }; delete next[taskId]; return next; });
    }
  };

  const handleToggleComplete = async (task) => {
    const nextStatus = task.status === 'Completed' ? 'Pending' : 'Completed';
    await handleQuickUpdate(task._id, { status: nextStatus });
  };

  const handleConfirmDelete = async () => {
    if (!taskToDelete) return;
    setDeletingTask(true);
    try {
      const data = await TaskAPI.deleteTask(taskToDelete._id);
      applyChange({ _id: data.taskId || taskToDelete._id }, true);
      toast.success('Task deleted');
      setTaskToDelete(null);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete task'));
      if (!err.response) fetchTasks();
    } finally {
      setDeletingTask(false);
    }
  };

  const handleStopSeries = async () => {
    if (!stoppingSeries) return;
    setSavingSeries(true);
    try {
      await TaskAPI.stopRepeatSeries(stoppingSeries._id);
      setStoppingSeries(null);
      toast.success('Future repeats stopped. Existing tasks preserved.');
      if (activeRead.current) seriesRefreshPending.current = true;
      else fetchTasks();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not stop repeat'));
    } finally { setSavingSeries(false); }
  };

  const boardColumns = useMemo(() => {
    return TASK_STATUSES.map((status) => ({
      status,
      items: tasks.filter((t) => t.status === status),
    }));
  }, [tasks]);

  return (
    <div className="space-y-6">
      {/* Top summary & primary action */}
      <section className="card-base p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl text-ink">
              Shared Tasks
            </h2>
            <p className="mt-1 text-sm text-muted">
              Organise personal, partner, and shared responsibilities together.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="btn-primary shrink-0"
          >
            <Plus className="h-4 w-4" />
            New task
          </button>
        </div>

        {/* Summary pills */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl border border-sand bg-linen/70 px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-muted">
              Total
            </p>
            <p className="mt-0.5 font-serif text-xl text-ink">{summary.total}</p>
          </div>
          <div className="rounded-xl border border-sand bg-linen/70 px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-muted">
              Pending
            </p>
            <p className="mt-0.5 font-serif text-xl text-ink">
              {summary.pending}
            </p>
          </div>
          <div className="rounded-xl border border-sand bg-linen/70 px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-muted">
              In Progress
            </p>
            <p className="mt-0.5 font-serif text-xl text-ink">
              {summary.inProgress}
            </p>
          </div>
          <div className="rounded-xl border border-sand bg-linen/70 px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-muted">
              Completed
            </p>
            <p className="mt-0.5 font-serif text-xl text-ink">
              {summary.completed}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setFilters((p) => ({ ...p, overdue: !p.overdue }))
            }
            className={`col-span-2 sm:col-span-1 rounded-xl border px-3.5 py-2.5 text-left transition-all ${
              filters.overdue
                ? 'border-blush bg-blush-light shadow-soft'
                : 'border-sand bg-linen/70 hover:border-blush/60'
            }`}
          >
            <p className="flex items-center gap-1 text-[11px] uppercase tracking-wider text-muted">
              <AlertCircle className="h-3 w-3 text-blush-dark" />
              Overdue
            </p>
            <p className="mt-0.5 font-serif text-xl text-ink">
              {summary.overdue}
            </p>
          </button>
        </div>
      </section>

      {/* View tabs & List/Board toggle */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-2xl border border-sand bg-surface p-1 shadow-soft">
          {VIEW_TABS.map((tab) => {
            const active = filters.view === tab.key;
            const label =
              tab.key === 'partner' && partner
                ? `${partner.name.split(' ')[0]}'s Tasks`
                : tab.label;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilters((p) => ({ ...p, view: tab.key }))}
                className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-medium transition-all ${
                  active
                    ? 'bg-taupe-light text-ink shadow-soft'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="inline-flex items-center self-start sm:self-auto rounded-2xl border border-sand bg-surface p-1 shadow-soft">
          <button
            type="button"
            onClick={() => setLayoutMode('list')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-all ${
              layoutMode === 'list'
                ? 'bg-taupe-light text-ink'
                : 'text-muted hover:text-ink'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            List
          </button>
          <button
            type="button"
            onClick={() => setLayoutMode('board')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-all ${
              layoutMode === 'board'
                ? 'bg-taupe-light text-ink'
                : 'text-muted hover:text-ink'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Board
          </button>
        </div>
      </section>

      {/* Search & Filters */}
      <section className="card-base p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              placeholder="Search tasks by title or notes..."
              value={filters.search}
              onChange={(e) =>
                setFilters((p) => ({ ...p, search: e.target.value }))
              }
              className="input-field pl-10"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={filters.status}
            onChange={(e) =>
              setFilters((p) => ({ ...p, status: e.target.value }))
            }
            className="input-field"
          >
            <option value="All">All statuses</option>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={filters.priority}
            onChange={(e) =>
              setFilters((p) => ({ ...p, priority: e.target.value }))
            }
            className="input-field"
          >
            <option value="All">All priorities</option>
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={filters.category}
            onChange={(e) =>
              setFilters((p) => ({ ...p, category: e.target.value }))
            }
            className="input-field"
          >
            <option value="All">All categories</option>
            {TASK_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by assigned user"
            value={filters.assignedTo}
            onChange={(e) =>
              setFilters((p) => ({ ...p, assignedTo: e.target.value }))
            }
            className="input-field"
          >
            <option value="All">Everyone</option>
            {user && <option value={user._id}>Me ({user.name.split(' ')[0]})</option>}
            {partner && (
              <option value={partner._id}>
                Partner ({partner.name.split(' ')[0]})
              </option>
            )}
            {partner && <option value="both">Shared (Both)</option>}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-sand/70 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setFilters((p) => ({ ...p, overdue: !p.overdue }))
              }
              className={`badge-soft border transition-all ${
                filters.overdue
                  ? 'border-blush bg-blush-light text-ink'
                  : 'border-sand bg-linen text-muted hover:text-ink'
              }`}
            >
              <AlertCircle className="h-3.5 w-3.5 text-blush-dark" />
              Overdue only
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="badge-soft border border-sand bg-surface text-muted hover:text-ink"
              >
                <RotateCcw className="h-3 w-3" />
                Reset filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-muted">
            <span>Sort by</span>
            <select
              aria-label="Sort tasks"
              value={filters.sort}
              onChange={(e) =>
                setFilters((p) => ({ ...p, sort: e.target.value }))
              }
              className="rounded-xl border border-sand bg-surface px-3 py-1.5 text-xs font-medium text-ink focus:border-taupe focus:outline-none"
            >
              <option value="newest">Newest first</option>
              <option value="dueDate_asc">Due date (soonest)</option>
              <option value="dueDate_desc">Due date (latest)</option>
              <option value="priority">Priority (high to low)</option>
            </select>
          </div>
        </div>
      </section>

      {repeatSeries.length > 0 && (
        <section className="card-base p-5 sm:p-6" aria-label="Repeating tasks">
          <div className="flex items-center gap-2">
            <Repeat2 className="h-5 w-5 text-taupe-dark" aria-hidden="true" />
            <h2 className="font-serif text-xl text-ink">Repeating tasks</h2>
          </div>
          <p className="mt-1 text-sm text-muted">Future occurrences appear automatically when due. Stop any schedule without deleting existing tasks.</p>
          <div className="mt-3 divide-y divide-sand">
            {repeatSeries.map(series => (
              <div key={series._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="break-words text-sm font-medium text-ink">{series.title}</p>
                  <p className="text-xs text-muted capitalize">{series.frequency} · Next: {formatTaskDueDate(series.nextDueDate)}</p>
                </div>
                <button type="button" onClick={() => setStoppingSeries(series)} className="btn-secondary text-xs">Stop repeating</button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Task content: loading, empty, list, or board */}
      {loading ? (
        <div className="space-y-3">
          <SkeletonBlock className="h-28 w-full rounded-2xl" />
          <SkeletonBlock className="h-28 w-full rounded-2xl" />
          <SkeletonBlock className="h-28 w-full rounded-2xl" />
        </div>
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title={
            hasActiveFilters ? 'No tasks match these filters' : 'No tasks yet'
          }
          description={
            hasActiveFilters
              ? 'Try clearing one of your active filters or search terms.'
              : 'Create your first shared or individual task to start planning together.'
          }
          action={
            hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="btn-secondary"
              >
                <RotateCcw className="h-4 w-4" />
                Clear filters
              </button>
            ) : (
              <button
                type="button"
                onClick={openCreateModal}
                className="btn-primary"
              >
                <Plus className="h-4 w-4" />
                Add your first task
              </button>
            )
          }
        />
      ) : layoutMode === 'list' ? (
        <section className="space-y-3">
          {tasks.map((task) => (
            <TaskCard
              key={task._id}
              task={task}
              busy={Boolean(pending[task._id])}
              currentUserId={user?._id}
              variant="list"
              onToggleComplete={handleToggleComplete}
              onQuickUpdate={handleQuickUpdate}
              onEdit={openEditModal}
              onDeleteRequest={setTaskToDelete}
            />
          ))}
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {boardColumns.map((col) => (
            <div
              key={col.status}
              className="flex flex-col rounded-2xl border border-sand bg-surface/60 p-4"
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <h3 className="font-serif text-lg text-ink">{col.status}</h3>
                <span className="badge-soft border border-sand bg-linen text-muted">
                  {col.items.length}
                </span>
              </div>
              <div className="space-y-3">
                {col.items.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-sand px-4 py-8 text-center text-xs text-muted">
                    No {col.status.toLowerCase()} tasks
                  </div>
                ) : (
                  col.items.map((task) => (
                    <TaskCard
                      key={task._id}
                      task={task}
                      busy={Boolean(pending[task._id])}
                      currentUserId={user?._id}
                      variant="board"
                      onToggleComplete={handleToggleComplete}
                      onQuickUpdate={handleQuickUpdate}
                      onEdit={openEditModal}
                      onDeleteRequest={setTaskToDelete}
                    />
                  ))
                )}
              </div>
            </div>
          ))}
        </section>
      )}

      {tasks.length > 0 && (
        <p className="text-center text-xs text-muted">
          Completed tasks appear at the bottom and are automatically removed 7
          days after completion.
        </p>
      )}

      {/* Create / Edit Modal */}
      <TaskModal
        isOpen={modalOpen}
        task={editingTask}
        user={user}
        partner={partner}
        saving={savingTask}
        onClose={() => {
          setModalOpen(false);
          setEditingTask(null);
        }}
        onSave={handleSaveTask}
      />

      <ConfirmModal
        isOpen={Boolean(stoppingSeries)}
        title="Stop repeating task?"
        message={`Future repeats of "${stoppingSeries?.title}" will stop. Existing tasks will remain untouched.`}
        confirmLabel="Stop repeating"
        loading={savingSeries}
        onConfirm={handleStopSeries}
        onCancel={() => setStoppingSeries(null)}
      />

      {/* Delete confirmation */}
      <ConfirmModal
        isOpen={Boolean(taskToDelete)}
        title="Delete task?"
        message={taskToDelete?.repeatSeriesId?.active
          ? `Remove this occurrence of "${taskToDelete.title}"? The repeating schedule will continue; use Stop repeating to end it.`
          : `Are you sure you want to remove "${taskToDelete?.title}"? This action cannot be undone.`}
        confirmLabel="Delete task"
        loading={deletingTask}
        onConfirm={handleConfirmDelete}
        onCancel={() => setTaskToDelete(null)}
      />
    </div>
  );
}
