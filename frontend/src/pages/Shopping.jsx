import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, CheckCircle2, ChevronRight, Loader2, Pencil, Plus, Search, ShoppingCart, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import ConfirmModal from '../components/ConfirmModal';
import { useWorkspace } from '../context/WorkspaceContext';
import { ShoppingAPI } from '../services/ShoppingAPI';
import { getErrorMessage } from '../services/AxiosConfig';
import { SHOPPING_CATEGORIES, applyShoppingChange, summarizeShopping, visibleShopping } from '../utils/shoppingCollection';

const INITIAL_FORM = { title: '', quantity: '1', category: 'Groceries' };
const FILTERS = [{ value: 'all', label: 'All items' }, { value: 'needed', label: 'Needed' }, { value: 'checked', label: 'Checked off' }];

export default function Shopping() {
  const { socket } = useWorkspace();
  const [serverItems, setServerItems] = useState([]);
  const [pending, setPending] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState(INITIAL_FORM);
  const [editing, setEditing] = useState(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');

  const pendingIds = useRef(new Set());
  const deletedIds = useRef(new Set());
  const activeRead = useRef(null);
  const currentSocket = useRef(socket);
  currentSocket.current = socket;
  const formInput = useRef(null);
  const busyForm = useRef(false);
  const busyDelete = useRef(false);

  const applyChange = useCallback((item, action = 'upsert') => {
    if (!item?._id) return;
    if (action === 'delete') deletedIds.current.add(item._id);
    else if (deletedIds.current.has(item._id)) return;
    activeRead.current?.changes.push([item, action]);
    setServerItems((prev) => applyShoppingChange(prev, item, action));
  }, []);

  const fetchItems = useCallback(async () => {
    if (activeRead.current) return;
    const read = { changes: [] };
    activeRead.current = read;
    try {
      const result = await ShoppingAPI.getItems();
      if (activeRead.current !== read) return;
      const snapshot = (result.items || []).filter((item) => !deletedIds.current.has(item._id));
      setServerItems(read.changes.reduce((items, [item, action]) => applyShoppingChange(items, item, action), snapshot));
      setLoadError('');
    } catch (error) {
      if (activeRead.current === read) setLoadError(getErrorMessage(error, 'Could not load the shopping list.'));
    } finally {
      if (activeRead.current === read) {
        activeRead.current = null;
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchItems();
    const refresh = () => { if (document.visibilityState === 'visible') fetchItems(); };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    const timer = setInterval(() => {
      if (!currentSocket.current?.connected) refresh();
    }, 45000);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
      clearInterval(timer);
      activeRead.current = null;
    };
  }, [fetchItems]);

  useEffect(() => {
    if (!socket) return undefined;
    const changed = ({ item, action } = {}) => applyChange(item, action);
    const refresh = () => fetchItems();
    socket.on('shopping:changed', changed);
    socket.on('connect', refresh);
    if (socket.connected) refresh();
    return () => {
      socket.off('shopping:changed', changed);
      socket.off('connect', refresh);
    };
  }, [socket, applyChange, fetchItems]);

  const items = useMemo(() => serverItems.map((item) =>
    Object.hasOwn(pending, item._id) ? { ...item, checked: pending[item._id] } : item
  ), [serverItems, pending]);
  const summary = useMemo(() => summarizeShopping(items), [items]);
  const visible = useMemo(() => visibleShopping(items, status, category, search), [items, status, category, search]);
  const percent = summary.total ? Math.round(summary.checked / summary.total * 100) : 0;

  const resetForm = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setFormError('');
  };

  const openEdit = (item) => {
    if (busyForm.current || pendingIds.current.has(item._id)) return;
    setEditing(item);
    setForm({ title: item.title, quantity: item.quantity, category: item.category });
    setFormError('');
    formInput.current?.focus();
    formInput.current?.scrollIntoView({ block: 'nearest' });
  };

  const saveItem = async (event) => {
    event.preventDefault();
    if (busyForm.current || (editing && pendingIds.current.has(editing._id))) return;
    const payload = { title: form.title.trim(), quantity: form.quantity.trim(), category: form.category };
    if (!payload.title || !payload.quantity) {
      setFormError('Enter an item name and quantity.');
      return;
    }
    const editPatch = editing ? Object.fromEntries(Object.entries(payload).filter(([key, value]) => editing[key] !== value)) : null;
    if (editing && !Object.keys(editPatch).length) { resetForm(); return; }
    busyForm.current = true;
    setSaving(true);
    setFormError('');
    try {
      const data = editing ? await ShoppingAPI.updateItem(editing._id, editPatch) : await ShoppingAPI.createItem(payload);
      applyChange(data.item);
      toast.success(editing ? 'Shopping item updated' : 'Added to your shopping list');
      resetForm();
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not save the item.'));
      if (!error.response || error.response.status === 404) fetchItems();
    } finally {
      busyForm.current = false;
      setSaving(false);
    }
  };

  const toggleItem = async (item) => {
    if (pendingIds.current.has(item._id) || (busyForm.current && editing?._id === item._id)) return;
    const next = !item.checked;
    pendingIds.current.add(item._id);
    setPending((prev) => ({ ...prev, [item._id]: next }));
    try {
      const data = await ShoppingAPI.updateItem(item._id, { checked: next });
      applyChange(data.item);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update the item.'));
      if (!error.response || error.response.status === 404 || error.response.status === 409) fetchItems();
    } finally {
      pendingIds.current.delete(item._id);
      setPending((prev) => {
        const updated = { ...prev };
        delete updated[item._id];
        return updated;
      });
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || busyDelete.current || pendingIds.current.has(deleteTarget._id)) return;
    const target = deleteTarget;
    busyDelete.current = true;
    pendingIds.current.add(target._id);
    setDeleting(true);
    try {
      await ShoppingAPI.deleteItem(target._id);
      applyChange(target, 'delete');
      if (editing?._id === target._id) resetForm();
      setDeleteTarget(null);
      toast.success('Shopping item removed');
    } catch (error) {
      if (error.response?.status === 404) {
        applyChange(target, 'delete');
        setDeleteTarget(null);
      } else {
        toast.error(getErrorMessage(error, 'Could not remove the item.'));
        if (!error.response) fetchItems();
      }
    } finally {
      pendingIds.current.delete(target._id);
      busyDelete.current = false;
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="card-base p-5 sm:p-7">
        <div className="flex items-start gap-3">
          <div className="rounded-2xl border border-sand bg-taupe-light/50 p-3 text-taupe-dark"><ShoppingCart aria-hidden="true" className="h-6 w-6" /></div>
          <div className="min-w-0">
            <h2 className="font-serif text-2xl text-ink sm:text-3xl">Shared shopping list</h2>
            <p className="mt-1 text-sm text-muted">Plan together, shop together. Updates sync with your partner.</p>
          </div>
        </div>
        <div className="mt-5">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="font-medium text-ink">{summary.remaining} needed · {summary.checked} checked off</span>
            <span className="text-muted">{percent}% done</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-sand/60" role="progressbar" aria-label="Shopping progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
            <div className="h-full rounded-full bg-taupe-dark transition-all duration-300 motion-reduce:transition-none" style={{ width: `${percent}%` }} />
          </div>
        </div>
      </section>

      <section className="card-base p-4 sm:p-6" aria-labelledby="shopping-form-heading">
        <div className="flex items-center justify-between gap-2">
          <h3 id="shopping-form-heading" className="font-serif text-xl text-ink">{editing ? 'Edit shopping item' : 'Quick add'}</h3>
          {editing && <button type="button" onClick={resetForm} disabled={saving} className="btn-secondary !px-2.5 !py-1.5 text-xs"><X className="h-3.5 w-3.5" aria-hidden="true" /> Cancel edit</button>}
        </div>
        <form onSubmit={saveItem} className="mt-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] xl:items-end">
            <label className="min-w-0 text-xs font-semibold text-muted">Item name
              <input ref={formInput} name="title" className="input-field mt-1 w-full" placeholder="e.g. Milk" maxLength={120} required value={form.title} onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))} disabled={saving} />
            </label>
            <label className="min-w-0 text-xs font-semibold text-muted">Quantity
              <input name="quantity" className="input-field mt-1 w-full" placeholder="e.g. 1 L" maxLength={40} required value={form.quantity} onChange={(e) => setForm((prev) => ({ ...prev, quantity: e.target.value }))} disabled={saving} />
            </label>
            <label className="min-w-0 text-xs font-semibold text-muted">Category
              <select name="category" className="input-field mt-1 w-full" value={form.category} onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))} disabled={saving}>
                {SHOPPING_CATEGORIES.map((choice) => <option key={choice}>{choice}</option>)}
              </select>
            </label>
            <button type="submit" disabled={saving} className="btn-primary min-h-11 w-full shrink-0">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : editing ? <Check className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Add item'}
            </button>
          </div>
          {formError && <p role="alert" className="rounded-xl border border-blush/50 bg-blush-light p-3 text-sm text-ink">{formError}</p>}
        </form>
      </section>

      <section className="card-base overflow-hidden" aria-label="Shopping checklist">
        <div className="border-b border-sand p-4 sm:p-5">
          <div className="flex flex-wrap gap-2" aria-label="Filter by status">
            {FILTERS.map(({ value, label }) => <button key={value} type="button" aria-pressed={status === value} onClick={() => setStatus(value)} className={`rounded-full border px-3 py-2 text-sm font-medium ${status === value ? 'border-taupe bg-taupe-light text-taupe-dark' : 'border-sand text-muted hover:bg-linen'}`}>{label}</button>)}
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="flex min-w-0 items-center gap-2 rounded-xl border border-sand bg-linen/40 px-3 py-2.5 text-muted">
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
              <input aria-label="Search shopping list" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search items" className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none" />
            </label>
            <select aria-label="Filter shopping category" className="input-field w-full min-w-0" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="All">All categories</option>
              {SHOPPING_CATEGORIES.map((choice) => <option key={choice}>{choice}</option>)}
            </select>
          </div>
        </div>
        {loading ? <div role="status" className="flex items-center gap-2 p-6 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading your list…</div>
          : loadError ? <div className="space-y-2 p-5"><p role="alert" className="text-sm text-blush-dark">{loadError}</p><button type="button" onClick={fetchItems} className="btn-secondary">Try again <ChevronRight className="h-4 w-4" aria-hidden="true" /></button></div> : null}
        {!loading && !loadError && visible.length === 0 && <div className="p-8 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-taupe" aria-hidden="true" />
          <p className="mt-3 font-serif text-xl text-ink">{summary.total ? 'No matching items' : 'Nothing on the list yet'}</p>
          <p className="mt-1 text-sm text-muted">{summary.total ? 'Try a different filter or search.' : 'Add groceries and household essentials above.'}</p>
        </div>}
        {visible.length > 0 && <ul className="divide-y divide-sand">
          {visible.map((item) => {
            const busy = Object.hasOwn(pending, item._id) || (deleting && deleteTarget?._id === item._id) || (saving && editing?._id === item._id);
            return <li key={item._id} className="flex min-w-0 items-center gap-2 p-3 sm:gap-4 sm:px-5 sm:py-4">
              <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl hover:bg-linen">
                <input type="checkbox" className="h-5 w-5 accent-taupe-dark focus-visible:ring-2 focus-visible:ring-taupe" checked={item.checked} disabled={busy} onChange={() => toggleItem(item)} aria-label={`Check off ${item.title}`} />
              </label>
              <div className="min-w-0 flex-1">
                <p className={`break-words text-sm font-semibold ${item.checked ? 'text-muted line-through' : 'text-ink'}`}>{item.title}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                  <span className="max-w-full break-words rounded-md bg-linen px-2 py-0.5">{item.quantity}</span>
                  <span>{item.category}</span>
                </div>
              </div>
              <button type="button" aria-label={`Edit ${item.title}`} disabled={busy || saving} onClick={() => openEdit(item)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-linen hover:text-ink disabled:opacity-50"><Pencil className="h-4 w-4" aria-hidden="true" /></button>
              <button type="button" aria-label={`Delete ${item.title}`} disabled={busy} onClick={() => setDeleteTarget(item)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-blush-light hover:text-blush-dark disabled:opacity-50"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
            </li>;
          })}
        </ul>}
      </section>
      <ConfirmModal isOpen={Boolean(deleteTarget)} title="Remove shopping item?" message={deleteTarget ? `Remove “${deleteTarget.title}” from both partners' shopping list?` : ''} loading={deleting} onCancel={() => setDeleteTarget(null)} onConfirm={confirmDelete} />
    </div>
  );
}
