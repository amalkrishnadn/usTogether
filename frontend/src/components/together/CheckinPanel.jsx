import { useCallback, useRef, useState } from 'react';
import { CalendarDays, Heart, HeartHandshake, Pencil, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../hooks/useAuth';
import { useWorkspace } from '../../context/WorkspaceContext';
import { TogetherAPI } from '../../services/TogetherAPI';
import { getErrorMessage } from '../../services/AxiosConfig';
import Avatar from '../Avatar';
import ConfirmModal from '../ConfirmModal';
import EmptyState from '../EmptyState';
import { localDateKey, prettyDate, MOODS, useTogetherData, TogetherError, TogetherLoading, Pagination, SaveLabel } from './TogetherShared';

function MoodFace({ mood }) {
  const item = MOODS.find(m => m.key === mood);
  return item ? <span className="inline-flex items-center gap-2 text-sm font-medium text-ink">
    <span className="text-2xl" aria-hidden="true">{item.emoji}</span>{item.label}
  </span> : null;
}

function MemberCheckinCard({ member, entry, isMe }) {
  return <article className="rounded-2xl border border-sand bg-linen/60 p-4 min-w-0">
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={member?.name || 'You'} src={member?.avatar} size="md" tone={isMe ? 'taupe' : 'blush'} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-sm text-ink">{isMe ? 'You' : member?.name || 'Your partner'}</p>
        <p className="text-xs text-muted">{entry ? 'Checked in' : 'Not checked in yet'}</p>
      </div>
      {entry && <span className="shrink-0"><MoodFace mood={entry.mood} /></span>}
    </div>
    {entry?.note && <p className="mt-3 text-sm text-ink leading-relaxed whitespace-pre-wrap break-words">{entry.note}</p>}
    {!entry && <p className="mt-3 text-sm text-muted">{isMe ? 'Take a moment to share how you feel.' : 'Their check-in will appear here when they share it.'}</p>}
  </article>;
}

function CheckinEditor({ dateKey, entry, reload }) {
  const [mood, setMood] = useState(entry?.mood || '');
  const [note, setNote] = useState(entry?.note || '');
  const [busy, setBusy] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const submit = async event => {
    event.preventDefault();
    if (!mood || pending.current) return;
    pending.current = true; setBusy(true); setError('');
    try {
      await TogetherAPI.saveCheckin(dateKey, { mood, note: note.trim() });
      toast.success(entry ? 'Check-in updated' : 'Check-in shared');
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save your check-in.'));
    } finally {
      pending.current = false; setBusy(false);
    }
  };
  const remove = async () => {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError('');
    try {
      await TogetherAPI.deleteCheckin(dateKey);
      setRemoveOpen(false);
      toast.success('Check-in removed');
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not remove your check-in.'));
      setRemoveOpen(false);
    } finally { pending.current = false; setBusy(false); }
  };
  return <form onSubmit={submit} className="card-base p-5 sm:p-6 space-y-5">
    <div>
      <h3 className="font-serif text-xl text-ink">{entry ? 'Update your check-in' : 'How are you feeling?'}</h3>
      <p className="mt-1 text-sm text-muted">A small moment to be honest with each other. Only members of your shared workspace see your mood and note.</p>
    </div>
    <fieldset disabled={busy}>
      <legend className="mb-2 text-sm font-medium text-ink">Choose your mood</legend>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {MOODS.map(item => <button
          type="button" key={item.key} aria-pressed={mood === item.key}
          onClick={() => setMood(item.key)}
          className={`min-w-0 flex flex-col items-center p-3 rounded-xl border transition-colors text-sm focus:outline-none focus:ring-2 focus:ring-taupe ${mood === item.key ? 'border-taupe-dark bg-taupe-light font-semibold text-ink' : 'border-sand bg-surface text-muted hover:bg-linen'}`}>
          <span aria-hidden="true" className="text-2xl leading-none">{item.emoji}</span><span className="mt-2">{item.label}</span>
        </button>)}
      </div>
    </fieldset>
    <div>
      <label htmlFor="checkin-note" className="block text-sm font-medium text-ink mb-2">A short note (optional)</label>
      <textarea id="checkin-note" className="input-field min-h-28 resize-y" value={note} maxLength={280} onChange={e => setNote(e.target.value)} disabled={busy} placeholder="Something on your mind, or a little thing that made your day…" />
      <p className="text-xs text-muted text-right mt-1">{note.length}/280</p>
    </div>
    {error && <p role="alert" className="text-sm text-[#955864] break-words">{error}</p>}
    <div className="flex flex-wrap justify-between items-center gap-2">
      <button type="submit" className="btn-primary" disabled={busy || !mood}><SaveLabel busy={busy}><Heart className="h-4 w-4" />{entry ? 'Update check-in' : 'Share check-in'}</SaveLabel></button>
      {entry && <button type="button" disabled={busy} className="btn-ghost text-[#955864]" onClick={() => setRemoveOpen(true)}><Trash2 className="h-4 w-4" />Remove</button>}
    </div>
    <ConfirmModal isOpen={removeOpen} title="Remove your check-in?" message="This removes your selected day's mood and note from the shared space. Your partner’s check-in stays unchanged." confirmLabel="Remove" loading={busy} onConfirm={remove} onCancel={() => setRemoveOpen(false)} />
  </form>;
}

export default function CheckinPanel() {
  const { user } = useAuth();
  const { partner } = useWorkspace();
  const today = localDateKey();
  const [dateKey, setDateKey] = useState(today);
  const [page, setPage] = useState(1);
  const changeDate = date => { if (date && date <= today) { setDateKey(date); setPage(1); } };
  const loader = useCallback(() => TogetherAPI.getCheckins(dateKey, page), [dateKey, page]);
  const { data, loading, error, reload } = useTogetherData(loader, `${dateKey}:${page}`);
  const selected = data?.selected || [];
  const own = selected.find(entry => entry.author?._id === user?._id);
  const partnerEntry = selected.find(entry => entry.author?._id === partner?._id);

  return <div className="space-y-5">
    <section className="card-base p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted flex items-center gap-2"><CalendarDays className="h-4 w-4" /> {dateKey === today ? 'Today' : 'Selected day'}</p>
          <h3 className="font-serif text-2xl text-ink mt-1">{prettyDate(dateKey)}</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {dateKey !== today && <button type="button" className="btn-secondary text-xs py-2 px-3" onClick={() => changeDate(today)}>Today</button>}
          <label className="sr-only" htmlFor="checkin-date">Check-in date</label>
          <input className="input-field w-auto max-w-full" id="checkin-date" type="date" min="1900-01-01" max={today} value={dateKey} onChange={e => changeDate(e.target.value)} />
        </div>
      </div>
      {error && <TogetherError error={error} retry={reload} />}
      {loading ? <TogetherLoading /> : data && <div className="grid gap-3 sm:grid-cols-2">
        <MemberCheckinCard member={user} entry={own} isMe />
        {partner ? <MemberCheckinCard member={partner} entry={partnerEntry} /> :
          <div className="rounded-2xl border border-dashed border-sand p-4 flex items-center gap-3 text-muted text-sm"><HeartHandshake className="h-5 w-5 shrink-0" /> Your partner’s check-ins will appear when they join.</div>}
      </div>}
    </section>
    {data && <CheckinEditor key={`${dateKey}:${own?.updatedAt || 'new'}`} dateKey={dateKey} entry={own} reload={reload} />}
    {data && <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div><h3 className="font-serif text-xl text-ink">Previous check-ins</h3><p className="text-xs text-muted mt-1">Earlier than {prettyDate(dateKey)}</p></div>
      </div>
      {!data.history.length ? <EmptyState icon={HeartHandshake} title="A fresh start" description="Earlier check-ins will be saved here for both of you to look back on." /> :
        <div className="grid gap-3 md:grid-cols-2">
          {data.history.map(entry => {
            const isMe = entry.author?._id === user?._id;
            return <article className="card-base p-4 min-w-0" key={entry._id}>
              <p className="text-xs text-muted mb-2">{prettyDate(entry.dateKey)}</p>
              <div className="flex items-center gap-3 min-w-0">
                <Avatar name={entry.author?.name || 'Member'} src={entry.author?.avatar} tone={isMe ? 'taupe' : 'blush'} size="sm" />
                <p className="text-sm text-ink font-medium truncate flex-1">{isMe ? 'You' : entry.author?.name || 'Partner'}</p>
                <MoodFace mood={entry.mood} />
              </div>
              {entry.note && <p className="mt-3 text-sm text-ink whitespace-pre-wrap break-words leading-relaxed">{entry.note}</p>}
              {isMe && <button type="button" className="btn-ghost px-0 mt-2" onClick={() => changeDate(entry.dateKey)}><Pencil className="h-3.5 w-3.5" /> Edit this day</button>}
            </article>;
          })}
        </div>}
      <Pagination page={page} total={data.total} pageSize={data.pageSize} onPage={setPage} />
    </section>}
  </div>;
}
