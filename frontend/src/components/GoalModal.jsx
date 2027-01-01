import { useLayoutEffect, useState } from 'react';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { Loader2, X } from 'lucide-react';
import MemberSelector, {
  getScopeFromMemberIds,
  resolveMemberIdsFromScope,
} from './MemberSelector';
import { toDateInputValue } from '../utils/dateUtils';

const GOAL_TYPES = ['Shared', 'Individual'];
const GOAL_STATUSES = ['Active', 'Paused', 'Completed'];

export default function GoalModal({
  isOpen,
  goal,
  user,
  partner,
  saving,
  onClose,
  onSave,
}) {
  const isEditing = Boolean(goal?._id);

  const [form, setForm] = useState({
    title: '',
    description: '',
    type: 'Shared',
    scope: 'both',
    targetDate: '',
    progress: 0,
    status: 'Active',
  });
  const [error, setError] = useState('');

  useLayoutEffect(() => {
    if (!isOpen) return;
    setError('');
    if (goal) {
      setForm({
        title: goal.title || '',
        description: goal.description || '',
        type: goal.type || 'Shared',
        scope: getScopeFromMemberIds(goal.assignedTo, user, partner),
        targetDate: toDateInputValue(goal.targetDate),
        progress: goal.progress ?? 0,
        status: goal.status || 'Active',
      });
    } else {
      setForm({
        title: '',
        description: '',
        type: partner ? 'Shared' : 'Individual',
        scope: partner ? 'both' : 'me',
        targetDate: '',
        progress: 0,
        status: 'Active',
      });
    }
  }, [isOpen, goal, user?._id, partner?._id]);

  const dialogRef = useDialogFocus(isOpen, onClose, saving);
  if (!isOpen) return null;

  const handleTypeChange = (type) => {
    setForm((prev) => ({
      ...prev,
      type,
      scope: type === 'Shared' && partner ? 'both' : prev.scope === 'both' ? 'me' : prev.scope,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setError('Please enter a goal title.');
      return;
    }

    onSave({
      title: form.title.trim(),
      description: form.description.trim(),
      type: form.type,
      assignedTo: resolveMemberIdsFromScope(form.scope, user, partner),
      targetDate: form.targetDate || null,
      progress: Number(form.progress),
      status: form.status,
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
        aria-label="Goal editor"
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-sand bg-surface shadow-elevated"
      >
        <div className="flex items-center justify-between border-b border-sand px-6 py-5">
          <div>
            <h2 className="font-serif text-2xl text-ink">
              {isEditing ? 'Edit Goal' : 'New Goal'}
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Set an individual milestone or a shared aspiration together.
            </p>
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

        <form
          id="goal-modal-form"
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
              htmlFor="goal-title"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
            >
              Goal title
            </label>
            <input
              id="goal-title"
              type="text"
              placeholder="e.g. Save for autumn Kyoto trip"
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
              htmlFor="goal-description"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
            >
              Description
            </label>
            <textarea
              id="goal-description"
              rows={3}
              placeholder="Why this matters and key milestones..."
              value={form.description}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
              className="input-field resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {GOAL_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleTypeChange(t)}
                className={`rounded-xl border py-2.5 text-xs font-medium transition-all ${
                  form.type === t
                    ? 'border-taupe bg-taupe-light text-ink shadow-soft'
                    : 'border-sand bg-linen/50 text-muted hover:text-ink'
                }`}
              >
                {t} Goal
              </button>
            ))}
          </div>

          <MemberSelector
            label="Owner"
            value={form.scope}
            onChange={(scope) => setForm((p) => ({ ...p, scope }))}
            user={user}
            partner={partner}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="goal-status"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Status
              </label>
              <select
                id="goal-status"
                value={form.status}
                onChange={(e) =>
                  setForm((p) => ({ ...p, status: e.target.value }))
                }
                className="input-field"
              >
                {GOAL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="goal-target"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Target date
              </label>
              <input
                id="goal-target"
                type="date"
                value={form.targetDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, targetDate: e.target.value }))
                }
                className="input-field"
              />
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label
                htmlFor="goal-progress"
                className="text-xs font-medium uppercase tracking-wider text-muted"
              >
                Progress
              </label>
              <span className="text-sm font-semibold text-ink">
                {form.progress}%
              </span>
            </div>
            <input
              id="goal-progress"
              type="range"
              min={0}
              max={100}
              step={5}
              value={form.progress}
              onChange={(e) =>
                setForm((p) => ({ ...p, progress: Number(e.target.value) }))
              }
              className="w-full accent-taupe"
            />
          </div>
        </form>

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
            form="goal-modal-form"
            disabled={saving}
            className="btn-primary"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEditing ? 'Save changes' : 'Create goal'}
          </button>
        </div>
      </div>
    </div>
  );
}
