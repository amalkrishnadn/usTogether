import { useLayoutEffect, useState } from 'react';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { Calendar, Loader2, Users, X } from 'lucide-react';
import Avatar from './Avatar';
import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from '../utils/constants';
import { formatShortDate, toDateInputValue } from '../utils/dateUtils';

export default function TaskModal({
  isOpen,
  task,
  user,
  partner,
  saving,
  onClose,
  onSave,
}) {
  const isEditing = Boolean(task?._id);

  const getInitialAssignment = () => {
    if (!task?.assignedTo?.length) return 'me';
    const ids = task.assignedTo.map((m) => (typeof m === 'string' ? m : m._id));
    const hasMe = user && ids.includes(user._id);
    const hasPartner = partner && ids.includes(partner._id);
    if (hasMe && hasPartner) return 'both';
    if (hasPartner && !hasMe) return 'partner';
    return 'me';
  };

  const [form, setForm] = useState({
    title: '',
    description: '',
    assigneeScope: 'me',
    priority: 'Medium',
    status: 'Pending',
    category: 'Personal',
    dueDate: '',
    repeat: 'none',
  });
  const [error, setError] = useState('');

  useLayoutEffect(() => {
    if (!isOpen) return;
    setError('');
    if (task) {
      setForm({
        title: task.title || '',
        description: task.description || '',
        assigneeScope: getInitialAssignment(),
        priority: task.priority || 'Medium',
        status: task.status || 'Pending',
        category: task.category || 'Personal',
        dueDate: toDateInputValue(task.dueDate),
        repeat: task.repeatSeriesId?.active ? task.repeatSeriesId.frequency : 'none',
      });
    } else {
      setForm({
        title: '',
        description: '',
        assigneeScope: 'me',
        priority: 'Medium',
        status: 'Pending',
        category: 'Personal',
        dueDate: '',
        repeat: 'none',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, task]);

  const dialogRef = useDialogFocus(isOpen, onClose, saving);
  if (!isOpen) return null;

  const resolveAssignedTo = (scope) => {
    if (scope === 'partner' && partner) return [partner._id];
    if (scope === 'both' && partner && user) return [user._id, partner._id];
    return user ? [user._id] : [];
  };

  const partnerFirst = partner?.name?.split(' ')[0] || 'Partner';
  const existingAssigneeIds = (task?.assignedTo || []).map((m) =>
    typeof m === 'string' ? m : m._id
  );
  const canCompleteExisting =
    !isEditing ||
    existingAssigneeIds.length === 0 ||
    Boolean(user && existingAssigneeIds.includes(user._id));
  const canSelectCompleted = isEditing
    ? canCompleteExisting && form.assigneeScope !== 'partner'
    : form.assigneeScope !== 'partner';

  const modalCopy = (() => {
    if (isEditing) {
      if (form.assigneeScope === 'me') {
        return {
          title: 'Edit Your Task',
          subtitle: 'Update details for your personal task.',
        };
      }
      if (form.assigneeScope === 'partner') {
        return {
          title: `Edit ${partnerFirst}'s Task`,
          subtitle: `Only ${partnerFirst} can mark this task as completed.`,
        };
      }
      return {
        title: 'Edit Shared Task',
        subtitle: 'Both partners can update and complete this shared task.',
      };
    }

    if (form.assigneeScope === 'me') {
      return {
        title: 'Your Task',
        subtitle: 'Add a task assigned to yourself.',
      };
    }
    if (form.assigneeScope === 'partner') {
      return {
        title: `${partnerFirst}'s Task`,
        subtitle: `Assign a task for ${partnerFirst} to complete.`,
      };
    }
    return {
      title: 'New Shared Task',
      subtitle: 'Add a shared task for both of you.',
    };
  })();

  const handleScopeChange = (scope) => {
    setForm((p) => ({
      ...p,
      assigneeScope: scope,
      status:
        !isEditing && scope === 'partner' && p.status === 'Completed'
          ? 'Pending'
          : p.status,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setError('Please enter a task title.');
      return;
    }

    if (form.repeat !== 'none' && !form.dueDate) {
      setError('Please choose the first due date for this repeating task.');
      return;
    }

    onSave({
      title: form.title.trim(),
      description: form.description.trim(),
      assignedTo: resolveAssignedTo(form.assigneeScope),
      priority: form.priority,
      status: form.status,
      category: form.category,
      dueDate: form.dueDate || null,
      repeat: form.repeat,
    });
  };

  return (
    <div className="fixed inset-0 !m-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-ink/30 backdrop-blur-[1px]"
        onClick={saving ? undefined : onClose}
        aria-hidden="true"
      />

      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={isEditing ? 'Edit task' : 'Create task'}
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-sand bg-surface shadow-elevated"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-sand px-6 py-5">
          <div>
            <h2 className="font-serif text-2xl text-ink">{modalCopy.title}</h2>
            <p className="mt-0.5 text-xs text-muted">{modalCopy.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close panel"
            className="rounded-xl p-2 text-muted hover:bg-linen hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form body */}
        <form
          id="task-modal-form"
          onSubmit={handleSubmit}
          className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-6"
        >
          {error && (
            <div className="rounded-xl border border-blush/60 bg-blush-light px-4 py-3 text-sm text-ink">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="task-title"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
            >
              Title
            </label>
            <input
              id="task-title"
              type="text"
              maxLength={160}
              placeholder="e.g. Plan weekend getaway or groceries"
              value={form.title}
              onChange={(e) => {
                setError('');
                setForm((p) => ({ ...p, title: e.target.value }));
              }}
              className="input-field"
              required
            />
          </div>

          <div>
            <label
              htmlFor="task-description"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
            >
              Description
            </label>
            <textarea
              id="task-description"
              rows={3}
              maxLength={2000}
              placeholder="Add helpful context, links, or notes..."
              value={form.description}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
              className="input-field resize-none"
            />
          </div>

          {/* Assigned to selector */}
          <div>
            <span className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted">
              Assigned to
            </span>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleScopeChange('me')}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-all ${
                  form.assigneeScope === 'me'
                    ? 'border-taupe bg-taupe-light text-ink shadow-soft'
                    : 'border-sand bg-linen/50 text-muted hover:text-ink'
                }`}
              >
                <Avatar name={user?.name} src={user?.avatar} size="xs" />
                <span className="truncate">Myself</span>
              </button>

              <button
                type="button"
                disabled={!partner}
                onClick={() => handleScopeChange('partner')}
                title={
                  partner
                    ? `Assign to ${partner.name}`
                    : 'Waiting for your partner to join'
                }
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-all disabled:opacity-45 disabled:cursor-not-allowed ${
                  form.assigneeScope === 'partner'
                    ? 'border-taupe bg-taupe-light text-ink shadow-soft'
                    : 'border-sand bg-linen/50 text-muted hover:text-ink'
                }`}
              >
                {partner ? (
                  <Avatar
                    name={partner.name}
                    src={partner.avatar}
                    size="xs"
                    tone="blush"
                  />
                ) : (
                  <Users className="h-3.5 w-3.5" />
                )}
                <span className="truncate">
                  {partner ? partner.name.split(' ')[0] : 'Partner'}
                </span>
              </button>

              <button
                type="button"
                disabled={!partner}
                onClick={() => handleScopeChange('both')}
                title={
                  partner
                    ? 'Assign to both of you'
                    : 'Waiting for your partner to join'
                }
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-all disabled:opacity-45 disabled:cursor-not-allowed ${
                  form.assigneeScope === 'both'
                    ? 'border-taupe bg-taupe-light text-ink shadow-soft'
                    : 'border-sand bg-linen/50 text-muted hover:text-ink'
                }`}
              >
                <Users className="h-3.5 w-3.5 text-taupe-dark" />
                <span>Both</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-priority"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Priority
              </label>
              <select
                id="task-priority"
                value={form.priority}
                onChange={(e) =>
                  setForm((p) => ({ ...p, priority: e.target.value }))
                }
                className="input-field"
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="task-status"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Status
              </label>
              <select
                id="task-status"
                value={form.status}
                disabled={isEditing && task?.status === 'Completed' && !canCompleteExisting}
                onChange={(e) =>
                  setForm((p) => ({ ...p, status: e.target.value }))
                }
                className="input-field disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {TASK_STATUSES.map((s) => (
                  <option
                    key={s}
                    value={s}
                    disabled={s === 'Completed' && !canSelectCompleted}
                  >
                    {s}
                  </option>
                ))}
              </select>
              {!canSelectCompleted && (
                <p className="mt-1 text-[11px] text-muted">
                  Only {partnerFirst} can mark this task completed.
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-category"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Category
              </label>
              <select
                id="task-category"
                value={form.category}
                onChange={(e) =>
                  setForm((p) => ({ ...p, category: e.target.value }))
                }
                className="input-field"
              >
                {TASK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="task-due-date"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Due date
              </label>
              <div className="relative">
                <input
                  id="task-due-date"
                  type="date"
                  required={form.repeat !== 'none'}
                  value={form.dueDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, dueDate: e.target.value }))
                  }
                  className="input-field"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-sand bg-linen/60 p-4">
            <label htmlFor="task-repeat" className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted">
              Repeat task
            </label>
            <select id="task-repeat" className="input-field" value={form.repeat}
              onChange={(e) => setForm(p => ({ ...p, repeat: e.target.value }))}>
              <option value="none">Never repeat</option>
              <option value="daily">Every day</option>
              <option value="weekly">Every week</option>
              <option value="monthly">Every month</option>
            </select>
            {form.repeat !== 'none' ? <p className="mt-2 text-xs leading-relaxed text-muted">
              Choose a due date. New occurrences appear on or after their due date when either partner opens the workspace.
              {isEditing && ' Editing this form also updates the future schedule. Existing occurrences are preserved.'}
            </p> : task?.repeatSeriesId?.active ? <p className="mt-2 text-xs text-muted">Saving will stop future repeats. Previously created tasks stay in your list.</p> : null}
          </div>

          {/* Task metadata when editing */}
          {isEditing && (
            <div className="rounded-2xl border border-sand bg-linen/70 p-4 text-xs text-muted space-y-1.5">
              <div className="flex items-center justify-between">
                <span>Created by</span>
                <span className="font-medium text-ink">
                  {task.createdBy?.name || 'Member'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Created on</span>
                <span className="inline-flex items-center gap-1 text-ink">
                  <Calendar className="h-3 w-3 text-muted" />
                  {formatShortDate(task.createdAt)}
                </span>
              </div>
              {task.completedAt && (
                <div className="flex items-center justify-between">
                  <span>Completed on</span>
                  <span className="font-medium text-ink">
                    {formatShortDate(task.completedAt)}
                    {task.completedBy?.name ? ` · ${task.completedBy.name.split(' ')[0]}` : ''}
                  </span>
                </div>
              )}
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-sand bg-linen/50 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="btn-secondary"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="task-modal-form"
            disabled={saving}
            className="btn-primary"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEditing ? 'Save changes' : 'Create task'}
          </button>
        </div>
      </div>
    </div>
  );
}
