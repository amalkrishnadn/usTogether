import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { Flame, Plus, Target } from 'lucide-react';
import toast from 'react-hot-toast';
import HabitCard from '../components/HabitCard';
import HabitModal from '../components/HabitModal';
import ConfirmModal from '../components/ConfirmModal';
import EmptyState from '../components/EmptyState';
import { SkeletonBlock } from '../components/LoadingSkeleton';
import { useAuth } from '../hooks/useAuth';
import { useWorkspace } from '../context/WorkspaceContext';
import { HabitAPI } from '../services/HabitAPI';
import { getErrorMessage } from '../services/AxiosConfig';

export default function Habits() {
  const { user } = useAuth();
  const { partner, socket } = useWorkspace();

  const [habits, setHabits] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState(null);
  const [savingHabit, setSavingHabit] = useState(false);

  const [habitToDelete, setHabitToDelete] = useState(null);
  const [deletingHabit, setDeletingHabit] = useState(false);

  const todayKey = format(new Date(), 'yyyy-MM-dd');

  const readVersion = useRef(0);
  const fetchHabits = useCallback(async () => {
    const version = ++readVersion.current;
    try {
      const data = await HabitAPI.getHabits(todayKey);
      if (version !== readVersion.current) return;
      setHabits(data.habits || []);
    } catch (err) {
      if (version === readVersion.current) toast.error(getErrorMessage(err, 'Could not load habits'));
    } finally {
      if (version === readVersion.current) setLoading(false);
    }
  }, [todayKey]);

  useEffect(() => {
    fetchHabits();
    return () => { readVersion.current++; };
  }, [fetchHabits]);

  useEffect(() => {
    if (!socket) return undefined;
    const sync = () => fetchHabits();
    socket.on('habit:created', sync);
    socket.on('habit:updated', sync);
    socket.on('habit:deleted', sync);
    return () => {
      socket.off('habit:created', sync);
      socket.off('habit:updated', sync);
      socket.off('habit:deleted', sync);
    };
  }, [socket, fetchHabits]);

  const stats = useMemo(() => {
    const myHabits = habits.filter((h) => h.isAssignedToMe);
    const checkedToday = myHabits.filter((h) => h.checkedInToday).length;
    const bestStreak = habits.reduce(
      (max, h) => Math.max(max, h.myStreak || 0),
      0
    );
    return {
      total: habits.length,
      myTotal: myHabits.length,
      checkedToday,
      bestStreak,
    };
  }, [habits]);

  const handleSaveHabit = async (payload) => {
    setSavingHabit(true);
    try {
      if (editingHabit?._id) {
        await HabitAPI.updateHabit(editingHabit._id, payload);
        toast.success('Habit updated');
      } else {
        await HabitAPI.createHabit(payload);
        toast.success('Habit created');
      }
      setModalOpen(false);
      setEditingHabit(null);
      await fetchHabits();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save habit'));
    } finally {
      setSavingHabit(false);
    }
  };

  const handleToggleCheckIn = async (habit) => {
    try {
      if (habit.checkedInToday) {
        await HabitAPI.undoCheckIn(habit._id, todayKey);
        toast.success('Check-in removed');
      } else {
        await HabitAPI.checkIn(habit._id, todayKey);
        toast.success('Habit checked in!');
      }
      await fetchHabits();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update check-in'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!habitToDelete) return;
    setDeletingHabit(true);
    try {
      await HabitAPI.deleteHabit(habitToDelete._id);
      toast.success('Habit deleted');
      setHabitToDelete(null);
      await fetchHabits();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete habit'));
    } finally {
      setDeletingHabit(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Goals & Habits Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-2xl border border-sand bg-surface p-1 shadow-soft">
          <Link
            to="/goals"
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-medium text-muted hover:text-ink"
          >
            <Target className="h-4 w-4" />
            Goals
          </Link>
          <Link
            to="/habits"
            className="inline-flex items-center gap-2 rounded-xl bg-taupe-light px-4 py-2 text-xs sm:text-sm font-medium text-ink shadow-soft"
          >
            <Flame className="h-4 w-4 text-taupe-dark" />
            Habits
          </Link>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingHabit(null);
            setModalOpen(true);
          }}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" />
          New habit
        </button>
      </div>

      {/* Summary card */}
      <section className="card-base p-5 sm:p-6">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl text-ink">
            Daily & Weekly Habits
          </h2>
          <p className="mt-1 text-sm text-muted">
            Build steady routines together with daily check-ins and streaks.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-sand bg-linen/70 px-4 py-3">
            <p className="text-[11px] uppercase tracking-wider text-muted">
              Active Habits
            </p>
            <p className="mt-0.5 font-serif text-xl text-ink">{stats.total}</p>
          </div>
          <div className="rounded-xl border border-sand bg-linen/70 px-4 py-3">
            <p className="text-[11px] uppercase tracking-wider text-muted">
              My Check-ins Today
            </p>
            <p className="mt-0.5 font-serif text-xl text-ink">
              {stats.checkedToday} / {stats.myTotal}
            </p>
          </div>
          <div className="rounded-xl border border-sand bg-linen/70 px-4 py-3">
            <p className="text-[11px] uppercase tracking-wider text-muted">
              Best Active Streak
            </p>
            <p className="mt-0.5 font-serif text-xl text-ink">
              {stats.bestStreak}
            </p>
          </div>
        </div>
      </section>

      {/* Habit list */}
      {loading ? (
        <div className="space-y-3">
          <SkeletonBlock className="h-36 w-full rounded-2xl" />
          <SkeletonBlock className="h-36 w-full rounded-2xl" />
        </div>
      ) : habits.length === 0 ? (
        <EmptyState
          icon={Flame}
          title="No habits tracked yet"
          description="Create a daily or weekly habit for yourself, your partner, or both of you."
          action={
            <button
              type="button"
              onClick={() => {
                setEditingHabit(null);
                setModalOpen(true);
              }}
              className="btn-primary"
            >
              <Plus className="h-4 w-4" />
              Add your first habit
            </button>
          }
        />
      ) : (
        <section className="space-y-4">
          {habits.map((habit) => (
            <HabitCard
              key={habit._id}
              habit={habit}
              onToggleCheckIn={handleToggleCheckIn}
              onEdit={(item) => {
                setEditingHabit(item);
                setModalOpen(true);
              }}
              onDeleteRequest={setHabitToDelete}
            />
          ))}
        </section>
      )}

      <HabitModal
        isOpen={modalOpen}
        habit={editingHabit}
        user={user}
        partner={partner}
        saving={savingHabit}
        onClose={() => {
          setModalOpen(false);
          setEditingHabit(null);
        }}
        onSave={handleSaveHabit}
      />

      <ConfirmModal
        isOpen={Boolean(habitToDelete)}
        title="Delete habit?"
        message={`Remove "${habitToDelete?.title}" and its completion history?`}
        confirmLabel="Delete habit"
        loading={deletingHabit}
        onConfirm={handleConfirmDelete}
        onCancel={() => setHabitToDelete(null)}
      />
    </div>
  );
}
