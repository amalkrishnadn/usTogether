import { AlertTriangle, Loader2, X } from 'lucide-react';
import { useDialogFocus } from '../hooks/useDialogFocus';

export default function ConfirmModal({
  isOpen,
  title = 'Confirm action',
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  loading = false,
  onConfirm,
  onCancel,
}) {
  const dialogRef = useDialogFocus(isOpen, onCancel, loading, 'button');
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 !m-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-ink/35 backdrop-blur-[1px]"
        onClick={loading ? undefined : onCancel}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-label={title}
        aria-describedby="confirm-description"
        aria-modal="true"
        className="relative z-10 w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto card-base p-6 shadow-elevated"
      >
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          aria-label="Close dialog"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-muted hover:bg-linen hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blush-light border border-blush/50 text-blush-dark">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1 pr-4">
            <h3 className="font-serif text-xl text-ink">{title}</h3>
            <p id="confirm-description" className="mt-1.5 text-sm leading-relaxed text-muted">
              {message}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="btn-secondary px-4 py-2 text-xs"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blush-dark px-4 py-2 text-xs font-medium text-white shadow-soft hover:opacity-90 disabled:opacity-50 transition-all"
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
