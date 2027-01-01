import { useEffect, useRef } from 'react';

const selector = 'button:not([disabled]), a[href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const visible = node => node.getClientRects().length > 0 && getComputedStyle(node).visibility !== 'hidden';

// Keep keyboard focus and scrolling inside the active overlay. Escape is ignored
// while a mutation is pending; the opening control is restored when possible.
export function useDialogFocus(open, onClose, busy = false, initial = 'field') {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  const busyRef = useRef(busy);
  closeRef.current = onClose;
  busyRef.current = busy;
  useEffect(() => {
    if (!open || !ref.current) return;
    const panel = ref.current;
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusable = () => Array.from(panel.querySelectorAll(selector)).filter(visible);
    const start = () => {
      const field = initial === 'field' ? panel.querySelector('input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled])') : null;
      (field || focusable()[0] || panel).focus({ preventScroll: true });
    };
    const frame = requestAnimationFrame(start);
    const keydown = event => {
      if (event.key === 'Escape') {
        event.preventDefault(); event.stopPropagation();
        if (!busyRef.current) closeRef.current?.();
      } else if (event.key === 'Tab') {
        const nodes = focusable();
        if (!nodes.length) { event.preventDefault(); panel.focus(); return; }
        const active = document.activeElement;
        if (event.shiftKey && (active === nodes[0] || !panel.contains(active))) {
          event.preventDefault(); nodes.at(-1).focus();
        } else if (!event.shiftKey && (active === nodes.at(-1) || !panel.contains(active))) {
          event.preventDefault(); nodes[0].focus();
        }
      }
    };
    const focusin = event => { if (!panel.contains(event.target)) start(); };
    document.addEventListener('keydown', keydown, true);
    document.addEventListener('focusin', focusin);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', keydown, true);
      document.removeEventListener('focusin', focusin);
      document.body.style.overflow = overflow;
      if (previous instanceof HTMLElement && previous.isConnected && previous !== document.body) previous.focus({ preventScroll: true });
    };
  }, [open, initial]);
  return ref;
}
