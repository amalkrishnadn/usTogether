import { X } from 'lucide-react';
import { useEffect } from 'react';
import { useDialogFocus } from '../hooks/useDialogFocus';
import Sidebar from './Sidebar';

export default function Navbar({ isOpen, onClose }) {
  const dialogRef = useDialogFocus(isOpen, onClose, false, 'button');
  useEffect(() => {
    if (!isOpen) return;
    const media = window.matchMedia('(min-width: 1024px)');
    const resize = () => { if (media.matches) onClose(); };
    media.addEventListener('change', resize);
    return () => media.removeEventListener('change', resize);
  }, [isOpen, onClose]);
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex lg:hidden">
      <div
        className="fixed inset-0 bg-ink/30 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Navigation menu" className="relative z-10 flex h-full w-64 max-w-[90vw] flex-col bg-surface shadow-elevated">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation menu"
          className="absolute right-3 top-5 rounded-lg p-1.5 text-muted hover:bg-linen hover:text-ink"
        >
          <X className="h-5 w-5" />
        </button>
        <Sidebar onNavigate={onClose} />
      </div>
    </div>
  );
}
