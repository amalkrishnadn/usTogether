import { useLayoutEffect, useState } from 'react';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { Loader2, X } from 'lucide-react';
import MemberSelector, {
  getScopeFromMemberIds,
  resolveMemberIdsFromScope,
} from './MemberSelector';

export default function HabitModal({
  isOpen,
  habit,
  user,
  partner,
  saving,
  onClose,
  onSave,
}) {
  const isEditing = Boolean(habit?._id);

  const [form, setForm] = useState({
    title: '',
    description: '',
    frequency: 'Daily',
    targetDaysPerWeek: 3,
    scope: 'both',
  });
  const [error, setError] = useState('');

  useLayoutEffect(() => {
    if (!isOpen) return;
    setError('');
    if (habit) {
      setForm({
        title: habit.title || '',
        description: habit.description || '',
        frequency: habit.frequency || 'Daily',
        targetDaysPerWeek: habit.targetDaysPerWeek || 3,
        scope: getScopeFromMemberIds(habit.assignedTo, user, partner),
      });
    } else {
      setForm({
        title: '',
        description: '',
        frequency: 'Daily',
        targetDaysPerWeek: 3,
        scope: partner ? 'both' : 'me',
      });
    }
  }, [isOpen, habit, user?._id, partner?._id]);

  const dialogRef = useDialogFocus(isOpen, onClose, saving);
  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setError('Please enter a habit title.');
      return;
    }

    onSave({
      title: form.title.trim(),
      description: form.description.trim(),
      frequency: form.frequency,
      targetDaysPerWeek:
        form.frequency === 'Daily' ? 7 : Number(form.targetDaysPerWeek),
      assignedTo: resolveMemberIdsFromScope(form.scope, user, partner),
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
        aria-label="Habit editor"
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-sand bg-surface shadow-elevated"
      >
        <div className="flex items-center justify-between border-b border-sand px-6 py-5">
          <div>
            <h2 className="font-serif text-2xl text-ink">
              {isEditing ? 'Edit Habit' : 'New Habit'}
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Build gentle daily or weekly routines individually or together.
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
          id="habit-modal-form"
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
              htmlFor="habit-title"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
            >
              Habit name
            </label>
            <input
              id="habit-title"
              type="text"
              placeholder="e.g. Evening walk, Read 20 minutes, Morning stretch"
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
              htmlFor="habit-description"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
            >
              Description (optional)
            </label>
            <textarea
              id="habit-description"
              rows={2}
              placeholder="Keep it small and repeatable..."
              value={form.description}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
              className="input-field resize-none"
            />
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted">
              Cadence
            </span>
            <div className="grid grid-cols-2 gap-3">
              {['Daily', 'Weekly'].map((freq) => (
                <button
                  key={freq}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, frequency: freq }))}
                  className={`rounded-xl border py-2.5 text-xs font-medium transition-all ${
                    form.frequency === freq
                      ? 'border-taupe bg-taupe-light text-ink shadow-soft'
                      : 'border-sand bg-linen/50 text-muted hover:text-ink'
                  }`}
                >
                  {freq}
                </button>
              ))}
            </div>
          </div>

          {form.frequency === 'Weekly' && (
            <div>
              <label
                htmlFor="habit-target-week"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Target days per week
              </label>
              <select
                id="habit-target-week"
                value={form.targetDaysPerWeek}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    targetDaysPerWeek: Number(e.target.value),
                  }))
                }
                className="input-field"
              >
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'day' : 'days'} per week
                  </option>
                ))}
              </select>
            </div>
          )}

          <MemberSelector
            label="Who tracks this habit?"
            value={form.scope}
            onChange={(scope) => setForm((p) => ({ ...p, scope }))}
            user={user}
            partner={partner}
          />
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
            form="habit-modal-form"
            disabled={saving}
            className="btn-primary"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEditing ? 'Save changes' : 'Create habit'}
          </button>
        </div>
      </div>
    </div>
  );
}
