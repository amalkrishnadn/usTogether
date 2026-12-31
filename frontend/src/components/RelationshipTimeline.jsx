import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarHeart, Heart, Pencil, Sparkles, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../hooks/useAuth';
import { useWorkspace } from '../context/WorkspaceContext';
import { WorkspaceAPI } from '../services/WorkspaceAPI';
import { getErrorMessage } from '../services/AxiosConfig';
import { dateKeyInZone, milestoneLabel, relationshipCalendar } from '../utils/relationshipCalendar';

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const localToday = () => dateKeyInZone(new Date(), zone());
const displayDate = key => new Intl.DateTimeFormat(undefined, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(key + 'T00:00:00Z'));
const countdown = days => days === 1 ? '1 day to go' : `${days} days to go`;

export default function RelationshipTimeline() {
  const { user } = useAuth();
  const { workspace, partner, updateWorkspace } = useWorkspace();
  const [relationship, setRelationship] = useState(null);
  const [today, setToday] = useState(localToday);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [unavailable, setUnavailable] = useState(false);
  const dlg = useRef(null);
  const editButton = useRef(null);
  const request = useRef(0);
  const prompted = useRef(new Set());
  const scope = workspace?._id && user?._id ? `${workspace._id}:${user._id}` : null;
  const promptKey = scope ? `ustogether:relationship-edit-prompt:v1:${scope}` : null;

  const fetchRelationship = useCallback(async () => {
    const version = ++request.current;
    if (!workspace?._id || !partner) { setRelationship(null); return; }
    try {
      const result = await WorkspaceAPI.getRelationship(zone());
      if (version !== request.current) return;
      setRelationship(result.relationship);
      setUnavailable(false);
    } catch {
      if (version === request.current) setUnavailable(true);
    }
  }, [workspace?._id, workspace?.anniversaryDate, partner?._id]);

  useEffect(() => {
    setRelationship(null);
    setOpen(false);
    fetchRelationship();
    return () => { request.current++; };
  }, [fetchRelationship]);

  useEffect(() => {
    const tick = () => setToday(localToday());
    const timer = setInterval(tick, 30000);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); window.removeEventListener('focus', tick); };
  }, []);

  const edit = useCallback((start) => {
    setDate(start || localToday());
    setError('');
    setOpen(true);
  }, []);

  useEffect(() => {
    if (!relationship?.ready || relationship.confirmed || !promptKey || prompted.current.has(promptKey)) return;
    let seen = false;
    try { seen = localStorage.getItem(promptKey) === 'seen'; } catch { /* unavailable storage */ }
    if (seen) return;
    prompted.current.add(promptKey);
    edit(relationship.dateKey);
  }, [relationship, promptKey, edit]);

  useEffect(() => {
    const modal = dlg.current;
    if (open && modal && !modal.open) modal.showModal();
    if (!open && modal?.open) modal.close();
  }, [open]);

  function dismiss() {
    if (saving) return;
    try { if (promptKey) localStorage.setItem(promptKey, 'seen'); } catch { /* optional */ }
    setOpen(false);
    editButton.current?.focus();
  }

  async function save(e) {
    e.preventDefault();
    if (!relationshipCalendar(date, localToday())) { setError('Choose a valid date on or before today.'); return; }
    setSaving(true); setError('');
    try {
      await updateWorkspace({ anniversaryDate: date });
      request.current++;
      setRelationship({ ready: true, confirmed: true, source: 'confirmed', dateKey: date });
      try { if (promptKey) localStorage.setItem(promptKey, 'seen'); } catch { /* optional */ }
      setOpen(false);
      toast.success('Your relationship date is saved for both of you.');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save your date. Please try again.'));
    } finally { setSaving(false); }
  }

  if (!partner) return null;
  if (unavailable && !relationship) return <section className="card-base flex flex-wrap items-center justify-between gap-3 p-4"><p className="text-sm text-muted">Relationship timeline could not load.</p><button className="btn-secondary text-xs" type="button" onClick={fetchRelationship}>Try again</button></section>;
  if (!relationship?.ready) return null;

  const stats = relationshipCalendar(relationship.dateKey, today);
  const celebration = stats?.celebrationMonths;
  const source = relationship.confirmed ? 'Your relationship start date' : relationship.source === 'estimated' ? 'Estimated from your workspace history' : 'The day you both joined UsTogether';
  return (
    <section id="relationship-timeline" aria-label="Relationship timeline" className="relative overflow-hidden rounded-3xl border border-blush/50 bg-gradient-to-br from-[#fff9f5] via-[#fceeed] to-[#f7f2e9] p-5 shadow-soft sm:p-7">
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 h-52 w-52 rounded-full border-[24px] border-white/45" />
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#995961]"><Heart className="h-4 w-4 fill-[#d9a8ae]" /> Our story</span>
        <button ref={editButton} type="button" className="btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs" onClick={() => edit(relationship.dateKey)}><Pencil className="h-3.5 w-3.5" /> Edit date</button>
      </div>
      <div className="relative mt-4 grid gap-4 md:grid-cols-[1.2fr_1fr] md:items-center">
        <div className="min-w-0">
          {stats ? <>
            <p className="text-xs font-medium text-muted">Day {stats.elapsedDays + 1} of your story</p>
            <h2 className="mt-1 font-serif text-4xl leading-tight text-ink sm:text-5xl" aria-label={`${stats.elapsedDays} days together`}><span className="tabular-nums">{stats.elapsedDays.toLocaleString()}</span> <span className="text-2xl sm:text-3xl">days together</span></h2>
            <p className="mt-2 text-sm text-muted">{source}: <strong className="font-medium text-ink">{displayDate(relationship.dateKey)}</strong></p>
            {!relationship.confirmed && <p className="mt-2 text-xs leading-relaxed text-[#995961]">Set or confirm your actual relationship date to personalize the counter and anniversary alerts.</p>}
          </> : <><h2 className="font-serif text-3xl text-ink">Your story starts here</h2><p className="mt-2 text-sm text-muted">Choose a relationship date to start your timeline.</p></>}
        </div>
        {stats && <div className="grid min-w-0 grid-cols-1 gap-2 min-[420px]:grid-cols-2 md:grid-cols-2">
          <div className="rounded-2xl border border-white bg-white/70 p-3.5"><CalendarHeart className="mb-1 h-4 w-4 text-[#995961]" /><p className="text-[10px] uppercase tracking-wider text-muted">Next monthly</p><p className="mt-1 font-serif text-lg leading-tight text-ink">{stats.nextMonthly.months} {stats.nextMonthly.months === 1 ? 'month' : 'months'}</p><p className="mt-1 text-xs text-muted">{displayDate(stats.nextMonthly.dateKey)}</p><p className="mt-1.5 text-xs font-semibold text-[#995961]">{countdown(stats.nextMonthly.days)}</p></div>
          <div className="rounded-2xl border border-white bg-white/70 p-3.5"><Sparkles className="mb-1 h-4 w-4 text-[#995961]" /><p className="text-[10px] uppercase tracking-wider text-muted">Next yearly</p><p className="mt-1 font-serif text-lg leading-tight text-ink">{stats.nextYearly.years} {stats.nextYearly.years === 1 ? 'year' : 'years'}</p><p className="mt-1 text-xs text-muted">{displayDate(stats.nextYearly.dateKey)}</p><p className="mt-1.5 text-xs font-semibold text-[#995961]">{countdown(stats.nextYearly.days)}</p></div>
        </div>}
      </div>
      {celebration > 0 && <div className="relative mt-4 flex items-center gap-3 rounded-2xl border border-blush/50 bg-white/80 p-4 text-[#995961]"><Sparkles className="h-6 w-6 shrink-0" /><div><h3 className="font-serif text-lg font-semibold">Happy {milestoneLabel(celebration)}!</h3><p className="text-xs text-muted">Here's to all the little moments you've shared, and many more.</p></div><Heart aria-hidden="true" className="ml-auto hidden h-6 w-6 shrink-0 fill-blush sm:block" /></div>}
      <dialog ref={dlg} aria-labelledby="relationship-dialog-title" onCancel={e => { e.preventDefault(); dismiss(); }} className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-md overflow-y-auto rounded-3xl border border-sand bg-[#fffaf7] p-6 text-ink shadow-elevated backdrop:bg-ink/40">
        <form onSubmit={save}>
          <div className="flex items-center justify-between gap-2"><span className="flex h-11 w-11 items-center justify-center rounded-full bg-blush-light text-[#995961]"><Heart className="h-5 w-5 fill-blush" /></span><button type="button" disabled={saving} onClick={dismiss} aria-label="Close date editor" className="rounded-lg p-2 hover:bg-linen"><X className="h-5 w-5" /></button></div>
          <h2 id="relationship-dialog-title" className="mt-4 font-serif text-2xl">When did your story begin?</h2>
          <p className="mt-2 text-sm text-muted">{relationship.confirmed ? 'Edit your shared relationship start date. Your partner will see the same date.' : 'We’ve started your counter using your shared workspace history. Edit the date to the day you committed, or confirm this date.'}</p>
          <label htmlFor="relationship-start" className="mt-5 block text-xs font-medium uppercase tracking-wider text-muted">Relationship start date</label>
          <input id="relationship-start" type="date" className="input-field mt-2" min="1900-01-01" max={today} required value={date} onChange={e => setDate(e.target.value)} autoFocus />
          {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
          <div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" disabled={saving} onClick={dismiss} className="btn-secondary">Maybe later</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save our date'}</button></div>
          <p className="mt-3 text-xs text-muted">Private to your shared workspace.</p>
        </form>
      </dialog>
    </section>
  );
}
