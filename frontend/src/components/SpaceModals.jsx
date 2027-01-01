import { useLayoutEffect, useState } from 'react';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { Loader2, X } from 'lucide-react';

function SlideModal({ isOpen, title, subtitle, saving, onClose, formId, submitLabel, children }) {
  const dialogRef = useDialogFocus(isOpen, onClose, saving);
  if (!isOpen) return null;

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
        aria-label={title}
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-sand bg-surface shadow-elevated"
      >
        <div className="flex items-center justify-between border-b border-sand px-6 py-5">
          <div>
            <h2 className="font-serif text-2xl text-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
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

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">{children}</div>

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
            form={formId}
            disabled={saving}
            className="btn-primary"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function NoteModal({ isOpen, note, saving, onClose, onSave }) {
  const [form, setForm] = useState({ title: '', content: '', pinned: false });

  useLayoutEffect(() => {
    if (!isOpen) return;
    setForm({
      title: note?.title || '',
      content: note?.content || '',
      pinned: Boolean(note?.pinned),
    });
  }, [isOpen, note]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    onSave({
      title: form.title.trim(),
      content: form.content.trim(),
      pinned: form.pinned,
    });
  };

  return (
    <SlideModal
      isOpen={isOpen}
      title={note?._id ? 'Edit Shared Note' : 'New Shared Note'}
      subtitle="Write thoughts, trip plans, or household reminders."
      saving={saving}
      onClose={onClose}
      formId="note-modal-form"
      submitLabel={note?._id ? 'Save note' : 'Create note'}
    >
      <form id="note-modal-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="space-field-1" className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted">
            Title
          </label>
          <input id="space-field-1"
            type="text"
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="e.g. Weekend recipe ideas"
            className="input-field"
            required
          />
        </div>

        <div>
          <label htmlFor="space-field-2" className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted">
            Note content
          </label>
          <textarea id="space-field-2"
            rows={8}
            value={form.content}
            onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))}
            placeholder="Write freely..."
            className="input-field resize-y"
          />
        </div>

        <label htmlFor="space-field-3" className="flex items-center gap-2.5 text-sm text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={form.pinned}
            onChange={(e) => setForm((p) => ({ ...p, pinned: e.target.checked }))}
            className="h-4 w-4 rounded border-sand text-taupe focus:ring-taupe"
          />
          Pin this note to the top
        </label>
      </form>
    </SlideModal>
  );
}

const BUCKET_CATEGORIES = ['Place', 'Activity', 'Experience', 'Milestone', 'Other'];

export function BucketModal({ isOpen, item, saving, onClose, onSave }) {
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Experience',
    location: '',
  });

  useLayoutEffect(() => {
    if (!isOpen) return;
    setForm({
      title: item?.title || '',
      description: item?.description || '',
      category: item?.category || 'Experience',
      location: item?.location || '',
    });
  }, [isOpen, item]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    onSave({
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      location: form.location.trim(),
    });
  };

  return (
    <SlideModal
      isOpen={isOpen}
      title={item?._id ? 'Edit Bucket List Item' : 'Add to Bucket List'}
      subtitle="Places to visit, activities to try, and experiences to share."
      saving={saving}
      onClose={onClose}
      formId="bucket-modal-form"
      submitLabel={item?._id ? 'Save changes' : 'Add item'}
    >
      <form id="bucket-modal-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted">
            Dream or experience
          </label>
          <input id="space-field-3"
            type="text"
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="e.g. Watch the sunrise in Cappadocia"
            className="input-field"
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="space-field-4" className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted">
              Category
            </label>
            <select id="space-field-4"
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              className="input-field"
            >
              {BUCKET_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="space-field-5" className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted">
              Location (optional)
            </label>
            <input id="space-field-5"
              type="text"
              value={form.location}
              onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
              placeholder="e.g. Kyoto, Japan"
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label htmlFor="space-field-6" className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted">
            Notes (optional)
          </label>
          <textarea id="space-field-6"
            rows={3}
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Best season, ideas, or details..."
            className="input-field resize-none"
          />
        </div>
      </form>
    </SlideModal>
  );
}

export function WishlistModal({ isOpen, item, saving, onClose, onSave }) {
  const [form, setForm] = useState({
    title: '',
    description: '',
    link: '',
    kind: 'Buy',
    estimatedPrice: '',
  });

  useLayoutEffect(() => {
    if (!isOpen) return;
    setForm({
      title: item?.title || '',
      description: item?.description || '',
      link: item?.link || '',
      kind: item?.kind || 'Buy',
      estimatedPrice: item?.estimatedPrice || '',
    });
  }, [isOpen, item]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    onSave({
      title: form.title.trim(),
      description: form.description.trim(),
      link: form.link.trim(),
      kind: form.kind,
      estimatedPrice: form.estimatedPrice.trim(),
    });
  };

  return (
    <SlideModal
      isOpen={isOpen}
      title={item?._id ? 'Edit Wishlist Item' : 'Add to Wishlist'}
      subtitle="Save thoughtful gifts, home pieces, or experiences you want together."
      saving={saving}
      onClose={onClose}
      formId="wishlist-modal-form"
      submitLabel={item?._id ? 'Save changes' : 'Add to wishlist'}
    >
      <form id="wishlist-modal-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="space-field-7" className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted">
            Item or experience
          </label>
          <input id="space-field-7"
            type="text"
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="e.g. Pour-over coffee kettle"
            className="input-field"
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="space-field-8" className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted">
              Type
            </label>
            <select id="space-field-8"
              value={form.kind}
              onChange={(e) => setForm((p) => ({ ...p, kind: e.target.value }))}
              className="input-field"
            >
              <option value="Buy">To Buy</option>
              <option value="Experience">Experience</option>
            </select>
          </div>
          <div>
            <label htmlFor="space-field-9" className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted">
              Price note (optional)
            </label>
            <input id="space-field-9"
              type="text"
              value={form.estimatedPrice}
              onChange={(e) =>
                setForm((p) => ({ ...p, estimatedPrice: e.target.value }))
              }
              placeholder="e.g. ~$120"
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label htmlFor="space-field-10" className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted">
            Link (optional)
          </label>
          <input id="space-field-10"
            type="url"
            value={form.link}
            onChange={(e) => setForm((p) => ({ ...p, link: e.target.value }))}
            placeholder="https://..."
            className="input-field"
          />
        </div>

        <div>
          <label htmlFor="space-field-11" className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted">
            Description (optional)
          </label>
          <textarea id="space-field-11"
            rows={3}
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Color, size, or why you both liked it..."
            className="input-field resize-none"
          />
        </div>
      </form>
    </SlideModal>
  );
}
