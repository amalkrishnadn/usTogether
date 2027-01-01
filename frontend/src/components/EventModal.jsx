import { useLayoutEffect, useState } from 'react';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { format } from 'date-fns';
import { Loader2, X } from 'lucide-react';
import MemberSelector, {
  getScopeFromMemberIds,
  resolveMemberIdsFromScope,
} from './MemberSelector';
import { EVENT_CATEGORIES } from '../utils/constants';

const toLocalDateTimeInput = (dateVal) => {
  if (!dateVal) return '';
  const dt = new Date(dateVal);
  if (Number.isNaN(dt.getTime())) return '';
  return format(dt, "yyyy-MM-dd'T'HH:mm");
};

export default function EventModal({
  isOpen,
  event,
  defaultDate,
  user,
  partner,
  saving,
  onClose,
  onSave,
}) {
  const isEditing = Boolean(event?._id);

  const [form, setForm] = useState({
    title: '',
    description: '',
    location: '',
    startDate: '',
    endDate: '',
    allDay: false,
    category: 'Date',
    scope: 'both',
  });
  const [error, setError] = useState('');

  useLayoutEffect(() => {
    if (!isOpen) return;
    setError('');

    if (event) {
      setForm({
        title: event.title || '',
        description: event.description || '',
        location: event.location || '',
        startDate: toLocalDateTimeInput(event.startDate),
        endDate: toLocalDateTimeInput(event.endDate),
        allDay: Boolean(event.allDay),
        category: event.category || 'Personal',
        scope: getScopeFromMemberIds(event.participants, user, partner),
      });
    } else {
      const baseDate = defaultDate ? new Date(defaultDate) : new Date();
      baseDate.setHours(18, 0, 0, 0);
      const endBase = new Date(baseDate.getTime() + 60 * 60 * 1000);
      setForm({
        title: '',
        description: '',
        location: '',
        startDate: toLocalDateTimeInput(baseDate),
        endDate: toLocalDateTimeInput(endBase),
        allDay: false,
        category: partner ? 'Date' : 'Personal',
        scope: partner ? 'both' : 'me',
      });
    }
  }, [isOpen, event, defaultDate, user?._id, partner?._id]);

  const dialogRef = useDialogFocus(isOpen, onClose, saving);
  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setError('Please enter an event title.');
      return;
    }
    if (!form.startDate || !form.endDate) {
      setError('Please provide both start and end dates.');
      return;
    }
    if (new Date(form.endDate) < new Date(form.startDate)) {
      setError('End date and time must be after the start date.');
      return;
    }

    onSave({
      title: form.title.trim(),
      description: form.description.trim(),
      location: form.location.trim(),
      startDate: new Date(form.startDate).toISOString(),
      endDate: new Date(form.endDate).toISOString(),
      allDay: form.allDay,
      category: form.category,
      participants: resolveMemberIdsFromScope(form.scope, user, partner),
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
        aria-label="Event editor"
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-sand bg-surface shadow-elevated"
      >
        <div className="flex items-center justify-between border-b border-sand px-6 py-5">
          <div>
            <h2 className="font-serif text-2xl text-ink">
              {isEditing ? 'Edit Event' : 'Schedule Event'}
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Shared plans appear on both partners’ calendars.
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
          id="event-modal-form"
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
              htmlFor="event-title"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
            >
              Event title
            </label>
            <input
              id="event-title"
              type="text"
              placeholder="e.g. Friday dinner, Dentist, Weekend hike"
              value={form.title}
              onChange={(e) => {
                setError('');
                setForm((p) => ({ ...p, title: e.target.value }));
              }}
              className="input-field"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="event-category"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Category
              </label>
              <select
                id="event-category"
                value={form.category}
                onChange={(e) =>
                  setForm((p) => ({ ...p, category: e.target.value }))
                }
                className="input-field"
              >
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="event-location"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Location (optional)
              </label>
              <input
                id="event-location"
                type="text"
                placeholder="e.g. Home, Bistro, Park"
                value={form.location}
                onChange={(e) =>
                  setForm((p) => ({ ...p, location: e.target.value }))
                }
                className="input-field"
              />
            </div>
          </div>

          <MemberSelector
            label="Participants"
            value={form.scope}
            onChange={(scope) => setForm((p) => ({ ...p, scope }))}
            user={user}
            partner={partner}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="event-start"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Starts
              </label>
              <input
                id="event-start"
                type="datetime-local"
                value={form.startDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, startDate: e.target.value }))
                }
                className="input-field"
                required
              />
            </div>

            <div>
              <label
                htmlFor="event-end"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Ends
              </label>
              <input
                id="event-end"
                type="datetime-local"
                value={form.endDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, endDate: e.target.value }))
                }
                className="input-field"
                required
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={form.allDay}
              onChange={(e) =>
                setForm((p) => ({ ...p, allDay: e.target.checked }))
              }
              className="h-4 w-4 rounded border-sand text-taupe focus:ring-taupe"
            />
            All-day event
          </label>

          <div>
            <label
              htmlFor="event-description"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
            >
              Notes / description
            </label>
            <textarea
              id="event-description"
              rows={3}
              placeholder="Reservation notes, agenda, or reminders..."
              value={form.description}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
              className="input-field resize-none"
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
            form="event-modal-form"
            disabled={saving}
            className="btn-primary"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEditing ? 'Save changes' : 'Create event'}
          </button>
        </div>
      </div>
    </div>
  );
}
