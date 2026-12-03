import { Calendar, Heart, Pencil, Trash2 } from 'lucide-react';
import Avatar from './Avatar';
import { formatTaskDueDate } from '../utils/dateUtils';

const STATUS_BADGES = {
  Active: 'border-taupe/40 bg-taupe-light text-ink',
  Paused: 'border-sand bg-linen text-muted',
  Completed: 'border-blush/50 bg-blush-light text-ink',
};

export default function GoalCard({
  goal,
  onEdit,
  onDeleteRequest,
  onProgressChange,
}) {
  const isShared = goal.type === 'Shared';

  return (
    <article className="card-interactive p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`badge-soft border ${
                STATUS_BADGES[goal.status] || STATUS_BADGES.Active
              }`}
            >
              {goal.status}
            </span>
            <span className="badge-soft border border-sand bg-linen text-muted">
              {isShared && (
                <Heart
                  className="h-3 w-3 text-blush-dark"
                  fill="#D9A8AE"
                  fillOpacity={0.4}
                />
              )}
              {goal.type}
            </span>
            {goal.targetDate && (
              <span className="inline-flex items-center gap-1 text-xs text-muted">
                <Calendar className="h-3.5 w-3.5" />
                Target {formatTaskDueDate(goal.targetDate)}
              </span>
            )}
          </div>

          <h3
            onClick={() => onEdit(goal)}
            className="mt-2.5 cursor-pointer font-serif text-xl text-ink hover:text-taupe-dark transition-colors"
          >
            {goal.title}
          </h3>
          {goal.description && (
            <p className="mt-1.5 text-sm text-muted line-clamp-2">
              {goal.description}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onEdit(goal)}
            aria-label="Edit goal"
            className="rounded-lg p-1.5 text-muted hover:bg-linen hover:text-ink"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteRequest(goal)}
            aria-label="Delete goal"
            className="rounded-lg p-1.5 text-muted hover:bg-blush-light hover:text-blush-dark"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mt-5">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="text-muted font-medium">Progress</span>
          <span className="font-semibold text-ink">{goal.progress}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-linen border border-sand/70">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              goal.status === 'Completed' ? 'bg-blush-dark' : 'bg-taupe'
            }`}
            style={{ width: `${goal.progress}%` }}
          />
        </div>

        {/* Quick progress increment controls */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex -space-x-1.5">
              {(goal.assignedTo || []).map((member, idx) => (
                <Avatar
                  key={member._id}
                  name={member.name}
                  src={member.avatar}
                  size="xs"
                  tone={idx === 1 ? 'blush' : 'taupe'}
                />
              ))}
            </div>
            <span className="text-xs text-muted">
              {(goal.assignedTo || []).length >= 2
                ? 'Both partners'
                : goal.assignedTo?.[0]?.name?.split(' ')[0] || 'Member'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {[0, 25, 50, 75, 100].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => onProgressChange(goal._id, pct)}
                className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                  goal.progress === pct
                    ? 'border-taupe bg-taupe-light text-ink'
                    : 'border-sand bg-surface text-muted hover:text-ink'
                }`}
              >
                {pct}%
              </button>
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}
