import { format, parseISO } from 'date-fns';
import { Check, Flame, History, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import Avatar from './Avatar';

export default function HabitCard({
  habit,
  onToggleCheckIn,
  onEdit,
  onDeleteRequest,
}) {
  const [showHistory, setShowHistory] = useState(false);

  const memberNameMap = new Map(
    (habit.assignedTo || []).map((m) => [m._id, m.name])
  );

  return (
    <article className="card-interactive p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge-soft border border-sand bg-linen text-ink">
              {habit.frequency}
              {habit.frequency === 'Weekly'
                ? ` · ${habit.targetDaysPerWeek}x/week`
                : ''}
            </span>
            {habit.myStreak > 0 && (
              <span className="badge-soft border border-blush/50 bg-blush-light text-ink">
                <Flame className="h-3.5 w-3.5 text-blush-dark" />
                {habit.myStreak}{' '}
                {habit.frequency === 'Daily' ? 'day' : 'week'} streak
              </span>
            )}
          </div>

          <h3
            onClick={() => onEdit(habit)}
            className="mt-2.5 cursor-pointer font-serif text-xl text-ink hover:text-taupe-dark transition-colors"
          >
            {habit.title}
          </h3>
          {habit.description && (
            <p className="mt-1 text-sm text-muted">{habit.description}</p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {habit.isAssignedToMe && (
            <button
              type="button"
              onClick={() => onToggleCheckIn(habit)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-all ${
                habit.checkedInToday
                  ? 'border-taupe bg-taupe text-white shadow-soft'
                  : 'border-sand bg-linen text-ink hover:border-taupe'
              }`}
            >
              <Check className="h-3.5 w-3.5" />
              {habit.checkedInToday ? 'Checked in' : 'Check in'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowHistory((p) => !p)}
            aria-label="Toggle completion history"
            title="Completion history"
            className="rounded-lg p-2 text-muted hover:bg-linen hover:text-ink"
          >
            <History className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onEdit(habit)}
            aria-label="Edit habit"
            className="rounded-lg p-2 text-muted hover:bg-linen hover:text-ink"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteRequest(habit)}
            aria-label="Delete habit"
            className="rounded-lg p-2 text-muted hover:bg-blush-light hover:text-blush-dark"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Per-member weekly tracker */}
      <div className="mt-4 space-y-3 border-t border-sand/70 pt-4">
        {(habit.memberStats || []).map((stat, idx) => (
          <div
            key={stat.userId}
            className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-center gap-2.5">
              <Avatar
                name={stat.name}
                src={stat.avatar}
                size="xs"
                tone={idx === 1 ? 'blush' : 'taupe'}
              />
              <span className="text-xs font-medium text-ink">
                {stat.name.split(' ')[0]}
              </span>
              <span className="text-xs text-muted">
                {stat.weeklyCount}/{stat.targetDays} this week · {stat.streak}{' '}
                streak
              </span>
            </div>

            {/* Last 7 days dots */}
            <div className="flex items-center gap-1.5">
              {stat.last7Days.map((day) => (
                <div
                  key={day.dateKey}
                  title={`${format(parseISO(day.dateKey), 'EEE, MMM d')}: ${
                    day.completed ? 'Completed' : 'Missed'
                  }`}
                  className={`flex h-6 w-6 items-center justify-center rounded-lg border text-[10px] font-medium transition-colors ${
                    day.completed
                      ? 'border-taupe bg-taupe-light text-ink'
                      : 'border-sand bg-linen/70 text-muted/70'
                  }`}
                >
                  {format(parseISO(day.dateKey), 'EEEEE')}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Expandable completion history */}
      {showHistory && (
        <div className="mt-4 rounded-xl border border-sand bg-linen/60 p-3.5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted mb-2">
            Recent Completion History
          </p>
          {habit.recentHistory?.length ? (
            <div className="flex flex-wrap gap-2">
              {habit.recentHistory.map((log) => (
                <span
                  key={log._id}
                  className="badge-soft border border-sand bg-surface text-xs text-ink"
                >
                  {format(parseISO(log.dateKey), 'MMM d')} ·{' '}
                  {(memberNameMap.get(log.userId) || 'Member').split(' ')[0]}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted">No check-ins recorded yet.</p>
          )}
        </div>
      )}
    </article>
  );
}
