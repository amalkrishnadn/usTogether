import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, Plus, Target } from 'lucide-react';
import toast from 'react-hot-toast';
import GoalCard from '../components/GoalCard';
import GoalModal from '../components/GoalModal';
import ConfirmModal from '../components/ConfirmModal';
import EmptyState from '../components/EmptyState';
import { SkeletonBlock } from '../components/LoadingSkeleton';
import { useAuth } from '../hooks/useAuth';
import { useWorkspace } from '../context/WorkspaceContext';
import { GoalAPI } from '../services/GoalAPI';
import { getErrorMessage } from '../services/AxiosConfig';

export default function Goals() {
  const { user } = useAuth();
  const { partner, socket } = useWorkspace();

  const [goals, setGoals] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    active: 0,
    paused: 0,
    completed: 0,
    averageProgress: 0,
  });
  const [loading, setLoading] = useState(true);

  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [savingGoal, setSavingGoal] = useState(false);

  const [goalToDelete, setGoalToDelete] = useState(null);
  const [deletingGoal, setDeletingGoal] = useState(false);

  const readVersion = useRef(0);
  const fetchGoals = useCallback(async () => {
    const version = ++readVersion.current;
    try {
      const data = await GoalAPI.getGoals({
        type: typeFilter,
        status: statusFilter,
      });
      if (version !== readVersion.current) return;
      setGoals(data.goals || []);
      if (data.summary) setSummary(data.summary);
    } catch (err) {
      if (version === readVersion.current) toast.error(getErrorMessage(err, 'Could not load goals'));
    } finally {
      if (version === readVersion.current) setLoading(false);
    }
  }, [typeFilter, statusFilter]);

  useEffect(() => {
    fetchGoals();
    return () => { readVersion.current++; };
  }, [fetchGoals]);

  useEffect(() => {
    if (!socket) return undefined;
    const sync = () => fetchGoals();
    socket.on('goal:created', sync);
    socket.on('goal:updated', sync);
    socket.on('goal:deleted', sync);
    return () => {
      socket.off('goal:created', sync);
      socket.off('goal:updated', sync);
      socket.off('goal:deleted', sync);
    };
  }, [socket, fetchGoals]);

  const handleSaveGoal = async (payload) => {
    setSavingGoal(true);
    try {
      if (editingGoal?._id) {
        await GoalAPI.updateGoal(editingGoal._id, payload);
        toast.success('Goal updated');
      } else {
        await GoalAPI.createGoal(payload);
        toast.success('Goal created');
      }
      setModalOpen(false);
      setEditingGoal(null);
      await fetchGoals();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save goal'));
    } finally {
      setSavingGoal(false);
    }
  };

  const handleProgressChange = async (goalId, progress) => {
    try {
      await GoalAPI.updateGoal(goalId, { progress });
      toast.success(`Progress updated to ${progress}%`);
      await fetchGoals();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update progress'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!goalToDelete) return;
    setDeletingGoal(true);
    try {
      await GoalAPI.deleteGoal(goalToDelete._id);
      toast.success('Goal deleted');
      setGoalToDelete(null);
      await fetchGoals();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete goal'));
    } finally {
      setDeletingGoal(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Goals & Habits Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-2xl border border-sand bg-surface p-1 shadow-soft">
          <Link
            to="/goals"
            className="inline-flex items-center gap-2 rounded-xl bg-taupe-light px-4 py-2 text-xs sm:text-sm font-medium text-ink shadow-soft"
          >
            <Target className="h-4 w-4 text-taupe-dark" />
            Goals
          </Link>
          <Link
            to="/habits"
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-medium text-muted hover:text-ink"
          >
            <Flame className="h-4 w-4" />
            Habits
          </Link>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingGoal(null);
            setModalOpen(true);
          }}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" />
          New goal
        </button>
      </div>

      {/* Summary card */}
      <section className="card-base p-5 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl text-ink">
              Shared & Personal Goals
            </h2>
            <p className="mt-1 text-sm text-muted">
              Track big milestones, trips, savings, and personal growth.
            </p>
          </div>
          <div className="w-full sm:w-64">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-muted">Overall progress</span>
              <span className="font-semibold text-ink">
                {summary.averageProgress}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-linen border border-sand">
              <div
                className="h-full rounded-full bg-taupe transition-all duration-300"
                style={{ width: `${summary.averageProgress}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-sand bg-linen/70 px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-muted">
              Total
            </p>
            <p className="mt-0.5 font-serif text-xl text-ink">{summary.total}</p>
          </div>
          <div className="rounded-xl border border-sand bg-linen/70 px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-muted">
              Active
            </p>
            <p className="mt-0.5 font-serif text-xl text-ink">
              {summary.active}
            </p>
          </div>
          <div className="rounded-xl border border-sand bg-linen/70 px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-muted">
              Paused
            </p>
            <p className="mt-0.5 font-serif text-xl text-ink">
              {summary.paused}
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
        </div>
      </section>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-sand bg-surface p-1">
          {['All', 'Shared', 'Individual'].map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setTypeFilter(type)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all ${
                typeFilter === type
                  ? 'bg-taupe-light text-ink'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter goals by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-sand bg-surface px-3.5 py-2 text-xs font-medium text-ink focus:border-taupe focus:outline-none"
        >
          <option value="All">All statuses</option>
          <option value="Active">Active</option>
          <option value="Paused">Paused</option>
          <option value="Completed">Completed</option>
        </select>
      </div>

      {/* Goals grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SkeletonBlock className="h-48 w-full rounded-2xl" />
          <SkeletonBlock className="h-48 w-full rounded-2xl" />
        </div>
      ) : goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No goals yet"
          description="Set a shared dream or individual milestone to track your progress together."
          action={
            <button
              type="button"
              onClick={() => {
                setEditingGoal(null);
                setModalOpen(true);
              }}
              className="btn-primary"
            >
              <Plus className="h-4 w-4" />
              Create your first goal
            </button>
          }
        />
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {goals.map((goal) => (
            <GoalCard
              key={goal._id}
              goal={goal}
              onEdit={(item) => {
                setEditingGoal(item);
                setModalOpen(true);
              }}
              onDeleteRequest={setGoalToDelete}
              onProgressChange={handleProgressChange}
            />
          ))}
        </section>
      )}

      <GoalModal
        isOpen={modalOpen}
        goal={editingGoal}
        user={user}
        partner={partner}
        saving={savingGoal}
        onClose={() => {
          setModalOpen(false);
          setEditingGoal(null);
        }}
        onSave={handleSaveGoal}
      />

      <ConfirmModal
        isOpen={Boolean(goalToDelete)}
        title="Delete goal?"
        message={`Remove "${goalToDelete?.title}"? This action cannot be undone.`}
        confirmLabel="Delete goal"
        loading={deletingGoal}
        onConfirm={handleConfirmDelete}
        onCancel={() => setGoalToDelete(null)}
      />
    </div>
  );
}
