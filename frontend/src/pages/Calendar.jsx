import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from 'date-fns';
import {
  CalendarDays,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Plus,
} from 'lucide-react';
import toast from 'react-hot-toast';
import EventCard from '../components/EventCard';
import EventModal from '../components/EventModal';
import ConfirmModal from '../components/ConfirmModal';
import EmptyState from '../components/EmptyState';
import { SkeletonBlock } from '../components/LoadingSkeleton';
import { useAuth } from '../hooks/useAuth';
import { useWorkspace } from '../context/WorkspaceContext';
import { EventAPI } from '../services/EventAPI';
import { TaskAPI } from '../services/TaskAPI';
import { getErrorMessage } from '../services/AxiosConfig';
import { EVENT_CATEGORIES } from '../utils/constants';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function Calendar() {
  const { user } = useAuth();
  const { partner, socket } = useWorkspace();

  const [viewMode, setViewMode] = useState('month');
  const [cursorDate, setCursorDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [categoryFilter, setCategoryFilter] = useState('All');

  const [events, setEvents] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [savingEvent, setSavingEvent] = useState(false);

  const [eventToDelete, setEventToDelete] = useState(null);
  const [deletingEvent, setDeletingEvent] = useState(false);

  const visibleRange = useMemo(() => {
    if (viewMode === 'week') {
      const start = startOfWeek(cursorDate, { weekStartsOn: 1 });
      const end = endOfWeek(cursorDate, { weekStartsOn: 1 });
      return { start, end };
    }
    const monthStart = startOfMonth(cursorDate);
    const monthEnd = endOfMonth(cursorDate);
    return {
      start: startOfWeek(monthStart, { weekStartsOn: 1 }),
      end: endOfWeek(monthEnd, { weekStartsOn: 1 }),
    };
  }, [cursorDate, viewMode]);

  const calendarDays = useMemo(() => {
    const days = [];
    let day = visibleRange.start;
    while (day <= visibleRange.end) {
      days.push(day);
      day = addDays(day, 1);
    }
    return days;
  }, [visibleRange]);

  const readVersion = useRef(0);
  const fetchCalendarData = useCallback(async () => {
    const version = ++readVersion.current;
    try {
      const [evRes, taskRes] = await Promise.all([
        EventAPI.getEvents({
          start: visibleRange.start.toISOString(),
          end: visibleRange.end.toISOString(),
          category: categoryFilter,
        }),
        TaskAPI.getTasks({ sort: 'dueDate_asc' }),
      ]);
      if (version !== readVersion.current) return;
      setEvents(evRes.events || []);
      setTasks((taskRes.tasks || []).filter((t) => Boolean(t.dueDate)));
    } catch (err) {
      if (version === readVersion.current) toast.error(getErrorMessage(err, 'Could not load calendar'));
    } finally {
      if (version === readVersion.current) setLoading(false);
    }
  }, [visibleRange, categoryFilter]);

  useEffect(() => {
    fetchCalendarData();
    return () => { readVersion.current++; };
  }, [fetchCalendarData]);

  useEffect(() => {
    if (!socket) return undefined;
    const sync = () => fetchCalendarData();
    socket.on('event:created', sync);
    socket.on('event:updated', sync);
    socket.on('event:deleted', sync);
    socket.on('task:created', sync);
    socket.on('task:updated', sync);
    socket.on('task:deleted', sync);
    return () => {
      socket.off('event:created', sync);
      socket.off('event:updated', sync);
      socket.off('event:deleted', sync);
      socket.off('task:created', sync);
      socket.off('task:updated', sync);
      socket.off('task:deleted', sync);
    };
  }, [socket, fetchCalendarData]);

  const getItemsForDay = useCallback(
    (day) => {
      const dayKey = format(day, 'yyyy-MM-dd');
      const dayEvents = events.filter((ev) => {
        const startKey = format(new Date(ev.startDate), 'yyyy-MM-dd');
        const endKey = format(new Date(ev.endDate), 'yyyy-MM-dd');
        return dayKey >= startKey && dayKey <= endKey;
      });
      const dayTasks = tasks.filter((t) => {
        const dueKey = t.dueDate.slice(0, 10);
        return dueKey === dayKey;
      });
      return { dayEvents, dayTasks };
    },
    [events, tasks]
  );

  const selectedDayItems = useMemo(
    () => getItemsForDay(selectedDate),
    [getItemsForDay, selectedDate]
  );

  const handlePrev = () => {
    setCursorDate((prev) =>
      viewMode === 'week' ? subWeeks(prev, 1) : subMonths(prev, 1)
    );
  };

  const handleNext = () => {
    setCursorDate((prev) =>
      viewMode === 'week' ? addWeeks(prev, 1) : addMonths(prev, 1)
    );
  };

  const handleToday = () => {
    const now = new Date();
    setCursorDate(now);
    setSelectedDate(now);
  };

  const openCreateModal = (dateForEvent = selectedDate) => {
    setSelectedDate(dateForEvent);
    setEditingEvent(null);
    setModalOpen(true);
  };

  const handleSaveEvent = async (payload) => {
    setSavingEvent(true);
    try {
      if (editingEvent?._id) {
        await EventAPI.updateEvent(editingEvent._id, payload);
        toast.success('Event updated');
      } else {
        await EventAPI.createEvent(payload);
        toast.success('Event scheduled');
      }
      setModalOpen(false);
      setEditingEvent(null);
      await fetchCalendarData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save event'));
    } finally {
      setSavingEvent(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!eventToDelete) return;
    setDeletingEvent(true);
    try {
      await EventAPI.deleteEvent(eventToDelete._id);
      toast.success('Event deleted');
      setEventToDelete(null);
      await fetchCalendarData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete event'));
    } finally {
      setDeletingEvent(false);
    }
  };

  const periodLabel =
    viewMode === 'week'
      ? `${format(visibleRange.start, 'MMM d')} – ${format(
          visibleRange.end,
          'MMM d, yyyy'
        )}`
      : format(cursorDate, 'MMMM yyyy');

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <section className="card-base p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl text-ink">
              Shared Calendar
            </h2>
            <p className="mt-1 text-sm text-muted">
              Date nights, appointments, and task deadlines in one shared view.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-sand bg-surface px-3.5 py-2 text-xs font-medium text-ink focus:border-taupe focus:outline-none"
            >
              <option value="All">All categories</option>
              {EVENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-xl border border-sand bg-linen p-1">
              {['month', 'week'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-all ${
                    viewMode === mode
                      ? 'bg-surface text-ink shadow-soft'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => openCreateModal(selectedDate)}
              className="btn-primary"
            >
              <Plus className="h-4 w-4" />
              New event
            </button>
          </div>
        </div>

        {/* Period navigation */}
        <div className="mt-5 flex flex-wrap gap-3 items-center justify-between border-t border-sand/70 pt-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous period"
              className="rounded-xl border border-sand bg-surface p-2 text-ink hover:bg-linen"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="rounded-xl border border-sand bg-surface px-3.5 py-2 text-xs font-medium text-ink hover:bg-linen"
            >
              Today
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next period"
              className="rounded-xl border border-sand bg-surface p-2 text-ink hover:bg-linen"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <h3 className="font-serif text-xl text-ink">{periodLabel}</h3>
        </div>
      </section>

      {loading ? (
        <SkeletonBlock className="h-96 w-full rounded-2xl" />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* Calendar Grid */}
          <section className="card-base overflow-hidden xl:col-span-2">
            <div className="grid grid-cols-7 border-b border-sand bg-linen/70">
              {WEEKDAYS.map((dayName) => (
                <div
                  key={dayName}
                  className="py-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-muted"
                >
                  {dayName}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7">
              {calendarDays.map((day) => {
                const isSelected = isSameDay(day, selectedDate);
                const isToday = isSameDay(day, new Date());
                const inMonth =
                  viewMode === 'week' || isSameMonth(day, cursorDate);
                const { dayEvents, dayTasks } = getItemsForDay(day);

                return (
                  <button
                    key={day.toISOString()}
                    type="button"
                    onClick={() => setSelectedDate(day)}
                    className={`group min-w-0 flex flex-col items-start border-b border-r border-sand/70 p-1 sm:p-2 text-left transition-colors ${
                      viewMode === 'week' ? 'min-h-[150px]' : 'min-h-[96px] sm:min-h-[110px]'
                    } ${
                      isSelected
                        ? 'bg-taupe-light/45'
                        : inMonth
                        ? 'bg-surface hover:bg-linen/60'
                        : 'bg-linen/40 text-muted hover:bg-linen/70'
                    }`}
                  >
                    <div className="flex flex-wrap w-full items-center justify-between">
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                          isToday
                            ? 'bg-taupe text-white'
                            : isSelected
                            ? 'bg-ink text-white'
                            : inMonth
                            ? 'text-ink'
                            : 'text-muted'
                        }`}
                      >
                        {format(day, 'd')}
                      </span>
                      {(dayEvents.length > 0 || dayTasks.length > 0) && (
                        <span className="text-[10px] text-muted sm:hidden">
                          {dayEvents.length + dayTasks.length}
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 hidden w-full space-y-1 sm:block">
                      {dayEvents.slice(0, 2).map((ev) => (
                        <div
                          key={ev._id}
                          className={`truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                            ev.category === 'Date'
                              ? 'bg-blush-light text-ink'
                              : 'bg-taupe-light text-ink'
                          }`}
                        >
                          {ev.title}
                        </div>
                      ))}
                      {dayTasks.slice(0, 2).map((t) => (
                        <div
                          key={t._id}
                          className={`truncate rounded-md border border-sand bg-linen px-1.5 py-0.5 text-[10px] ${
                            t.status === 'Completed'
                              ? 'line-through text-muted'
                              : 'text-ink'
                          }`}
                        >
                          ✓ {t.title}
                        </div>
                      ))}
                      {dayEvents.length + dayTasks.length > 3 && (
                        <span className="block px-1 text-[10px] text-muted">
                          +{dayEvents.length + dayTasks.length - 3} more
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Selected Day Agenda */}
          <section className="space-y-4">
            <div className="card-base p-5">
              <div className="flex flex-wrap gap-2 items-center justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted">
                    Selected Day
                  </p>
                  <h3 className="mt-1 font-serif text-xl text-ink">
                    {format(selectedDate, 'EEEE, MMM d')}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => openCreateModal(selectedDate)}
                  className="btn-secondary px-3 py-2 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add event
                </button>
              </div>
            </div>

            {selectedDayItems.dayEvents.length === 0 &&
            selectedDayItems.dayTasks.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="Nothing scheduled"
                description="No events or task deadlines on this date."
                action={
                  <button
                    type="button"
                    onClick={() => openCreateModal(selectedDate)}
                    className="btn-primary text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Schedule event
                  </button>
                }
              />
            ) : (
              <div className="space-y-3">
                {selectedDayItems.dayEvents.map((ev) => (
                  <EventCard
                    key={ev._id}
                    event={ev}
                    onEdit={(item) => {
                      setEditingEvent(item);
                      setModalOpen(true);
                    }}
                    onDeleteRequest={setEventToDelete}
                  />
                ))}

                {selectedDayItems.dayTasks.length > 0 && (
                  <div className="card-base p-4 space-y-2.5">
                    <div className="flex flex-wrap gap-2 items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted">
                        <CheckSquare className="h-3.5 w-3.5 text-taupe-dark" />
                        Task Deadlines
                      </span>
                      <Link
                        to="/tasks"
                        className="text-xs font-medium text-taupe-dark hover:underline"
                      >
                        Manage tasks
                      </Link>
                    </div>
                    {selectedDayItems.dayTasks.map((task) => (
                      <Link
                        key={task._id}
                        to="/tasks"
                        className="flex items-center justify-between gap-2 rounded-xl border border-sand bg-linen/70 px-3 py-2 text-sm hover:border-taupe/60 transition-colors"
                      >
                        <span
                          className={`truncate ${
                            task.status === 'Completed'
                              ? 'line-through text-muted'
                              : 'text-ink'
                          }`}
                        >
                          {task.title}
                        </span>
                        <span className="badge-soft border border-sand bg-surface text-[11px] text-muted shrink-0">
                          {task.status}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      <EventModal
        isOpen={modalOpen}
        event={editingEvent}
        defaultDate={selectedDate}
        user={user}
        partner={partner}
        saving={savingEvent}
        onClose={() => {
          setModalOpen(false);
          setEditingEvent(null);
        }}
        onSave={handleSaveEvent}
      />

      <ConfirmModal
        isOpen={Boolean(eventToDelete)}
        title="Delete event?"
        message={`Remove "${eventToDelete?.title}" from your shared calendar?`}
        confirmLabel="Delete event"
        loading={deletingEvent}
        onConfirm={handleConfirmDelete}
        onCancel={() => setEventToDelete(null)}
      />
    </div>
  );
}
