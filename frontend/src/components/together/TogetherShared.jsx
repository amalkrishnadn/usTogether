import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, LoaderCircle } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { getErrorMessage } from '../../services/AxiosConfig';
import { SkeletonBlock } from '../LoadingSkeleton';

export const localDateKey = (date = new Date()) =>
  [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');

export const prettyDate = (dateKey) => {
  if (!dateKey) return '';
  return new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
    .format(new Date(dateKey + 'T12:00:00Z'));
};

export const MOODS = [
  { key: 'great', emoji: '😊', label: 'Great' },
  { key: 'good', emoji: '🙂', label: 'Good' },
  { key: 'okay', emoji: '😐', label: 'Okay' },
  { key: 'tired', emoji: '😴', label: 'Tired' },
  { key: 'low', emoji: '😔', label: 'Low' },
];
export const CATEGORIES = [
  { key: 'milestone', label: 'Milestone' },
  { key: 'anniversary', label: 'Anniversary' },
  { key: 'adventure', label: 'Adventure' },
  { key: 'everyday', label: 'Little moment' },
];

// Latest request wins. Partner actions update the current view, while a focus
// or reconnect catches changes made while the app was in the background.
export function useTogetherData(loader, key) {
  const { socket } = useWorkspace();
  const request = useRef(0);
  const [state, setState] = useState({ key: '', data: null, loading: true, error: '' });
  const reload = useCallback(async () => {
    const id = ++request.current;
    setState(prev => prev.key === key ? { ...prev, loading: !prev.data, error: '' } : { key, data: null, loading: true, error: '' });
    try {
      const data = await loader();
      if (request.current === id) setState({ key, data, loading: false, error: '' });
    } catch (error) {
      if (request.current === id) {
        setState(prev => ({ ...prev, key, loading: false, error: getErrorMessage(error, 'Could not load this space.') }));
      }
    }
  }, [loader, key]);

  useEffect(() => {
    reload();
    return () => { request.current += 1; };
  }, [reload]);
  useEffect(() => {
    socket?.on('together:changed', reload);
    socket?.on('connect', reload);
    window.addEventListener('focus', reload);
    return () => {
      socket?.off('together:changed', reload);
      socket?.off('connect', reload);
      window.removeEventListener('focus', reload);
    };
  }, [socket, reload]);

  return state.key === key ? { ...state, reload } : { data: null, loading: true, error: '', reload };
}

export function TogetherLoading() {
  return <div role="status" aria-label="Loading your shared space" className="space-y-3">
    <SkeletonBlock className="h-28 w-full rounded-2xl" />
    <SkeletonBlock className="h-24 w-full rounded-2xl" />
  </div>;
}

export function TogetherError({ error, retry }) {
  return <div className="card-base flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
    <p role="alert" className="text-sm text-ink break-words">{error}</p>
    <button type="button" onClick={retry} className="btn-secondary shrink-0">Retry</button>
  </div>;
}

export function Pagination({ page, total, pageSize, onPage }) {
  if (total <= pageSize && page === 1) return null;
  return <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-sm text-muted">
    <span>{total ? Math.min((page - 1) * pageSize + 1, total) : 0}–{Math.min(page * pageSize, total)} of {total}</span>
    <div className="flex items-center gap-2">
      <button type="button" className="btn-secondary px-3 py-2 disabled:opacity-40" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /> Previous</button>
      <button type="button" className="btn-secondary px-3 py-2 disabled:opacity-40" disabled={page * pageSize >= total} onClick={() => onPage(page + 1)} aria-label="Next page">Next <ChevronRight className="h-4 w-4" /></button>
    </div>
  </div>;
}

export function SaveLabel({ busy, children }) {
  return <>{busy && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}{children}</>;
}
