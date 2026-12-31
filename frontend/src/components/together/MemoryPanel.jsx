import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, CalendarHeart, Heart, MapPin, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { TogetherAPI } from '../../services/TogetherAPI';
import { getErrorMessage } from '../../services/AxiosConfig';
import ConfirmModal from '../ConfirmModal';
import EmptyState from '../EmptyState';
import { localDateKey, prettyDate, CATEGORIES, TogetherError, TogetherLoading, Pagination, SaveLabel, useTogetherData } from './TogetherShared';

const categoryIcons = { milestone: Sparkles, anniversary: Heart, adventure: MapPin, everyday: BookOpen };

function MemoryForm({ memory, onSaved, onCancel }) {
  const [title, setTitle] = useState(memory?.title || '');
  const [dateKey, setDateKey] = useState(memory?.dateKey || localDateKey());
  const [category, setCategory] = useState(memory?.category || 'everyday');
  const [note, setNote] = useState(memory?.note || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const submit = async (e) => {
    e.preventDefault();
    if (pending.current || !title.trim() || !dateKey) return;
    pending.current = true; setBusy(true); setError('');
    try {
      const payload = { title: title.trim(), dateKey, category, note: note.trim() };
      if (memory) await TogetherAPI.updateMemory(memory._id, payload);
      else await TogetherAPI.createMemory(payload);
      toast.success(memory ? 'Memory updated' : 'Memory added to your timeline');
      await onSaved();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save this memory.'));
    } finally { pending.current = false; setBusy(false); }
  };
  return <form onSubmit={submit} className="card-base p-5 sm:p-6 space-y-4">
    <div>
      <h3 className="font-serif text-xl text-ink">{memory ? 'Edit memory' : 'Save a moment'}</h3>
      <p className="mt-1 text-sm text-muted">Capture a special date or a little moment. Both members can edit memories in your shared timeline.</p>
    </div>
    <div>
      <label htmlFor="memory-title" className="block font-medium text-sm text-ink mb-1.5">Memory title</label>
      <input id="memory-title" className="input-field" required maxLength={100} value={title} onChange={e => setTitle(e.target.value)} disabled={busy} placeholder="The day we…" />
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="min-w-0">
        <label htmlFor="memory-date" className="block font-medium text-sm text-ink mb-1.5">Date</label>
        <input id="memory-date" className="input-field min-w-0" required type="date" min="1900-01-01" max="2100-12-31" value={dateKey} onChange={e => setDateKey(e.target.value)} disabled={busy} />
      </div>
      <div className="min-w-0">
        <label htmlFor="memory-category" className="block font-medium text-sm text-ink mb-1.5">Category</label>
        <select id="memory-category" className="input-field" value={category} onChange={e => setCategory(e.target.value)} disabled={busy}>{CATEGORIES.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}</select>
      </div>
    </div>
    <div>
      <label htmlFor="memory-note" className="block font-medium text-sm text-ink mb-1.5">What made it special? (optional)</label>
      <textarea id="memory-note" className="input-field min-h-28 resize-y" maxLength={1500} value={note} onChange={e => setNote(e.target.value)} disabled={busy} placeholder="Write a little detail you want to remember…" />
      <p className="mt-1 text-xs text-muted text-right">{note.length}/1,500</p>
    </div>
    {error && <p role="alert" className="text-sm text-[#955864] break-words">{error}</p>}
    <div className="flex flex-wrap items-center justify-end gap-2">
      <button className="btn-secondary" type="button" onClick={onCancel} disabled={busy}>Cancel</button>
      <button className="btn-primary" type="submit" disabled={busy || !title.trim() || !dateKey}><SaveLabel busy={busy}>{memory ? 'Update memory' : 'Save memory'}</SaveLabel></button>
    </div>
  </form>;
}

function MemoryCard({ memory, onEdit, onDelete }) {
  const Icon = categoryIcons[memory.category] || Heart;
  const label = CATEGORIES.find(item => item.key === memory.category)?.label || 'Memory';
  return <article className="relative card-base p-4 sm:p-5 min-w-0">
    <div aria-hidden="true" className="absolute -left-[21px] top-8 h-3 w-3 rounded-full border-2 border-linen bg-taupe" />
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-sand bg-linen px-2.5 py-1 text-xs font-medium text-ink"><Icon className="h-3.5 w-3.5 text-taupe-dark" aria-hidden="true" />{label}</span>
        <p className="mt-2 text-xs font-medium text-muted">{prettyDate(memory.dateKey)}</p>
        <h3 className="font-serif text-xl text-ink mt-1 break-words">{memory.title}</h3>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button type="button" aria-label={`Edit ${memory.title}`} className="btn-ghost p-2" onClick={() => onEdit(memory)}><Pencil className="h-4 w-4" /></button>
        <button type="button" aria-label={`Remove ${memory.title}`} className="btn-ghost p-2 text-[#955864]" onClick={() => onDelete(memory)}><Trash2 className="h-4 w-4" /></button>
      </div>
    </div>
    {memory.note && <p className="mt-3 text-sm text-ink leading-relaxed whitespace-pre-wrap break-words">{memory.note}</p>}
    {memory.createdBy?.name && <p className="mt-4 text-xs text-muted">Added by {memory.createdBy.name}</p>}
  </article>;
}

export default function MemoryPanel() {
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState(null);
  const [remove, setRemove] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const formRef = useRef(null);
  const loader = useCallback(() => TogetherAPI.getMemories(page), [page]);
  const { data, loading, error, reload } = useTogetherData(loader, `memories:${page}`);
  useEffect(() => {
    if (editor !== null) {
      formRef.current?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
      formRef.current?.querySelector('input')?.focus({ preventScroll: true });
    }
  }, [editor]);
  useEffect(() => {
    if (data && page > 1 && !data.memories.length) setPage(page - 1);
  }, [data, page]);
  const saved = async () => {
    setEditor(null);
    if (page === 1) await reload();
    else setPage(1);
  };
  const deleteMemory = async () => {
    if (!remove || deleting) return;
    setDeleting(true);
    try {
      await TogetherAPI.deleteMemory(remove._id);
      setRemove(null);
      toast.success('Memory removed');
      await reload();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not remove this memory.'));
    } finally { setDeleting(false); }
  };
  return <div className="space-y-5">
    <section className="card-base p-5 sm:p-6 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
      <div>
        <p className="text-xs text-muted flex items-center gap-1.5"><CalendarHeart className="h-4 w-4" /> Your story, together</p>
        <h3 className="font-serif text-2xl text-ink mt-1">Memory timeline</h3>
        <p className="mt-1 text-sm text-muted">The milestones, anniversaries and little moments worth remembering.</p>
      </div>
      <button type="button" className="btn-primary shrink-0" onClick={() => setEditor({})} disabled={editor !== null}><Plus className="h-4 w-4" /> Add memory</button>
    </section>
    {editor !== null && <div ref={formRef}><MemoryForm key={editor._id || 'new'} memory={editor._id ? editor : null} onSaved={saved} onCancel={() => setEditor(null)} /></div>}
    {error && <TogetherError error={error} retry={reload} />}
    {loading ? <TogetherLoading /> : data && <>
      {!data.memories.length ?
        <EmptyState icon={CalendarHeart} title="Every story starts somewhere" description="Save your first milestone, anniversary or ordinary moment. It will appear in this shared timeline in date order." action={<button type="button" className="btn-primary" onClick={() => setEditor({})} disabled={editor !== null}><Plus className="h-4 w-4" /> Save a memory</button>} /> :
        <div className="relative border-l border-sand ml-1 pl-4 space-y-3">
          {data.memories.map(memory => <MemoryCard key={memory._id} memory={memory} onEdit={setEditor} onDelete={setRemove} />)}
        </div>}
      <Pagination page={page} total={data.total} pageSize={data.pageSize} onPage={setPage} />
    </>}
    <ConfirmModal isOpen={Boolean(remove)} title="Remove this memory?" message="This memory will be removed from the shared timeline for both of you." confirmLabel="Remove" loading={deleting} onConfirm={deleteMemory} onCancel={() => setRemove(null)} />
  </div>;
}
