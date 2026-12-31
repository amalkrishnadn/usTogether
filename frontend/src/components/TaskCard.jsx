import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Circle,
  Pencil,
  Repeat2,
  Trash2,
} from 'lucide-react';
import Avatar from './Avatar';
import { TASK_PRIORITIES, TASK_STATUSES } from '../utils/constants';
import {
  formatShortDate,
  formatTaskDueDate,
  isTaskDueToday,
  isTaskOverdue,
} from '../utils/dateUtils';

const PRIORITY_STYLES = {
  High: 'bg-blush-light text-ink border-blush/50',
  Medium: 'bg-taupe-light text-ink border-sand',
  Low: 'bg-linen text-muted border-sand',
};

export default function TaskCard({
  task,
  currentUserId,
  busy = false,
  variant = 'list',
  onToggleComplete,
  onQuickUpdate,
  onEdit,
  onDeleteRequest,
}) {
  const isCompleted = task.status === 'Completed';
  const overdue = isTaskOverdue(task);
  const dueToday = isTaskDueToday(task);

  const assignees = task.assignedTo || [];
  const canComplete =
    assignees.length === 0 ||
    assignees.some((m) => (typeof m === 'string' ? m : m._id) === currentUserId);
  const assigneeLabel =
    assignees.length >= 2
      ? 'Both'
      : assignees[0]?._id === currentUserId
      ? 'Me'
      : assignees[0]?.name?.split(' ')[0] || 'Unassigned';

  return (
    <article
      className={`card-interactive p-4 sm:p-5 ${
        isCompleted ? 'opacity-80 bg-surface/85' : ''
      }`}
    >
      <div className="flex items-start gap-3.5">
        {/* Complete toggle */}
        <button
          type="button"
          disabled={busy || !canComplete}
          onClick={() => onToggleComplete(task)}
          title={
            canComplete
              ? isCompleted
                ? 'Mark task as pending'
                : 'Complete task'
              : `Only ${assigneeLabel} can mark this task as completed`
          }
          aria-label={isCompleted ? 'Mark task as pending' : 'Complete task'}
          className={`mt-0.5 shrink-0 transition-colors ${
            canComplete
              ? 'text-taupe-dark hover:text-ink'
              : 'text-muted/40 cursor-not-allowed'
          }`}
        >
          {isCompleted ? (
            <CheckCircle2 className="h-5 w-5 text-taupe-dark" />
          ) : (
            <Circle className="h-5 w-5 text-muted hover:text-taupe-dark" />
          )}
        </button>

        {/* Content */}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3
                onClick={() => onEdit(task)}
                className={`cursor-pointer font-sans text-base font-medium leading-snug text-ink hover:text-taupe-dark transition-colors ${
                  isCompleted ? 'line-through text-muted' : ''
                }`}
              >
                {task.title}
              </h3>
              {task.description && (
                <p
                  className={`mt-1 text-sm text-muted ${
                    variant === 'board' ? 'line-clamp-2' : 'line-clamp-2'
                  }`}
                >
                  {task.description}
                </p>
              )}
            </div>

            {/* Edit & delete actions */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onEdit(task)}
                disabled={busy}
                aria-label="Edit task"
                className="rounded-lg p-1.5 text-muted hover:bg-linen hover:text-ink transition-colors"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteRequest(task)}
                disabled={busy}
                aria-label="Delete task"
                className="rounded-lg p-1.5 text-muted hover:bg-blush-light hover:text-blush-dark transition-colors"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Badges & inline controls */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="badge-soft border border-sand bg-linen text-ink">
              {task.category}
            </span>

            {task.repeatSeriesId?.active && (
              <span className="badge-soft border border-taupe/35 bg-taupe-light text-ink">
                <Repeat2 className="h-3.5 w-3.5 text-taupe-dark" aria-hidden="true" />
                {({ daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' })[task.repeatSeriesId.frequency]} repeat
              </span>
            )}

            {/* Inline priority selector */}
            <select
              aria-label="Change priority"
              disabled={busy}
              value={task.priority}
              onChange={(e) =>
                onQuickUpdate(task._id, { priority: e.target.value })
              }
              className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium focus:outline-none ${
                PRIORITY_STYLES[task.priority] || PRIORITY_STYLES.Medium
              }`}
            >
              {TASK_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p} Priority
                </option>
              ))}
            </select>

            {/* Inline status selector */}
            <select
              aria-label="Change status"
              value={task.status}
              disabled={busy || (isCompleted && !canComplete)}
              title={
                !canComplete
                  ? `Only ${assigneeLabel} can mark this task as completed`
                  : undefined
              }
              onChange={(e) =>
                onQuickUpdate(task._id, { status: e.target.value })
              }
              className="cursor-pointer rounded-full border border-sand bg-surface px-2.5 py-1 text-xs font-medium text-ink focus:border-taupe focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {TASK_STATUSES.map((s) => (
                <option
                  key={s}
                  value={s}
                  disabled={s === 'Completed' && !canComplete}
                >
                  {s}
                </option>
              ))}
            </select>

            {task.dueDate && (
              <span
                className={`badge-soft border ${
                  overdue
                    ? 'border-blush/60 bg-blush-light text-ink'
                    : dueToday
                    ? 'border-taupe/50 bg-taupe-light text-ink'
                    : 'border-sand bg-surface text-muted'
                }`}
              >
                {overdue ? (
                  <AlertCircle className="h-3.5 w-3.5 text-blush-dark" />
                ) : (
                  <Calendar className="h-3.5 w-3.5 text-muted" />
                )}
                {overdue
                  ? `Overdue · ${formatTaskDueDate(task.dueDate)}`
                  : dueToday
                  ? 'Due today'
                  : formatTaskDueDate(task.dueDate)}
              </span>
            )}
          </div>

          {/* Footer metadata */}
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-sand/70 pt-3 text-xs text-muted">
            <div className="flex items-center gap-2">
              <div className="flex -space-x-1.5">
                {assignees.map((member, idx) => (
                  <Avatar
                    key={member._id}
                    name={member.name}
                    src={member.avatar}
                    size="xs"
                    tone={idx === 1 ? 'blush' : 'taupe'}
                  />
                ))}
              </div>
              <span>
                Assigned to <strong className="font-medium text-ink">{assigneeLabel}</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {variant === 'list' && (
                <span>
                  Created {formatShortDate(task.createdAt)}
                  {task.createdBy?.name
                    ? ` by ${task.createdBy.name.split(' ')[0]}`
                    : ''}
                </span>
              )}
              {isCompleted && task.completedAt && (
                <span className="text-taupe-dark font-medium">
                  Completed {formatShortDate(task.completedAt)}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
