import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, Wallet, PiggyBank, Pencil, Trash2, RefreshCw, ReceiptText, Target, LockKeyhole, UsersRound, UserRound } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useAuth } from '../hooks/useAuth';
import { FinanceAPI, PersonalFinanceAPI, PartnerFinanceAPI } from '../services/FinanceAPI';
import { getErrorMessage } from '../services/AxiosConfig';
import ConfirmModal from '../components/ConfirmModal';
import { FINANCE_CATEGORIES, formatRupees, parseRupees, rupeeInput, localDateKey, percentage } from '../utils/financeUtils';

const headings = { expense: 'expense', budget: 'monthly budget', goal: 'savings goal', contribution: 'savings progress' };
const Field = ({ label, id, children }) => (
  <div className="min-w-0">
    <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">{label}</label>
    {children}
  </div>
);
const Amount = ({ id, value, onChange, allowZero = false }) => (
  <div className="relative">
    <span className="pointer-events-none absolute left-3 top-2.5 text-muted">₹</span>
    <input id={id} type="text" inputMode="decimal" value={value} onChange={e => onChange(e.target.value)} required={!allowZero} placeholder={allowZero ? '0.00' : '0.00'} className="input-field !pl-8" aria-describedby={id + "-help"} />
    <span id={id + "-help"} className="sr-only">Rupees, up to two decimal places.</span>
  </div>
);
function FinanceEditor({ editor, month, members, currentId, onCancel, onSave, busy, serverError, personal }) {
  const item = editor.item || {};
  const today = localDateKey();
  const [form, setForm] = useState({
    title: item.title || '',
    amount: rupeeInput(item.amountPaise),
    category: item.category || FINANCE_CATEGORIES[0],
    dateKey: item.dateKey || (month === today.slice(0, 7) ? today : month + '-01'),
    paidBy: String(item.paidBy || currentId || members[0]?._id || ''),
    target: rupeeInput(item.targetPaise),
    initial: '',
    targetDate: item.targetDate || '',
    direction: 'add',
  });
  const [error, setError] = useState('');
  const set = (key, value) => setForm(x => ({ ...x, [key]: value }));
  const editorRef = useRef(null);
  useEffect(() => { editorRef.current?.scrollIntoView({ block: 'start', behavior: 'auto' }); editorRef.current?.focus({ preventScroll: true }); }, []);
  const submit = (event) => {
    event.preventDefault();
    setError('');
    let payload;
    if (editor.type === 'expense') {
      const amountPaise = parseRupees(form.amount);
      if (!form.title.trim() || amountPaise === null || !form.dateKey || (!personal && !form.paidBy)) return setError(personal ? 'Enter the expense name, a valid amount and date.' : 'Enter the expense name, a valid amount, date and paying member.');
      payload = { title: form.title.trim(), amountPaise, category: form.category, dateKey: form.dateKey, ...(personal ? {} : { paidBy: form.paidBy }) };
    } else if (editor.type === 'budget') {
      const amountPaise = parseRupees(form.amount);
      if (amountPaise === null) return setError('Enter a positive budget amount (up to two decimal places).');
      payload = { amountPaise };
    } else if (editor.type === 'goal') {
      const targetPaise = parseRupees(form.target);
      const savedPaise = parseRupees(form.initial || '0', true);
      if (!form.title.trim() || targetPaise === null || (!item._id && savedPaise === null)) return setError('Enter a goal name and valid savings amounts.');
      payload = { title: form.title.trim(), targetPaise, targetDate: form.targetDate || null };
      if (!item._id) payload.savedPaise = savedPaise;
    } else {
      const amountPaise = parseRupees(form.amount);
      if (amountPaise === null) return setError('Enter a valid savings amount.');
      payload = { amountPaise, direction: form.direction };
    }
    onSave(payload);
  };
  return (
    <section ref={editorRef} tabIndex={-1} className="card-base p-5 sm:p-6 scroll-mt-24 border-t-4 border-t-taupe">
      <h2 className="font-serif text-xl text-ink">{editor.type === 'contribution' ? 'Update savings progress' : (item._id ? 'Edit ' : 'Set ') + headings[editor.type]}</h2>
      <p className="mt-1 text-sm text-muted">{editor.type === 'contribution' ? 'Record money you saved elsewhere. This does not transfer funds.' : 'This record is visible only to the members of your workspace.'}</p>
      <form className="mt-4 space-y-4" onSubmit={submit}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {['expense', 'goal'].includes(editor.type) && <Field label="Name" id="finance-title"><input id="finance-title" required maxLength={120} className="input-field" value={form.title} onChange={e => set('title', e.target.value)} placeholder={editor.type === 'expense' ? 'e.g. Weekly groceries' : 'e.g. Weekend trip'} /></Field>}
          {editor.type !== 'goal' && <Field label={editor.type === 'budget' ? 'Budget for ' + month : 'Amount'} id="finance-amount"><Amount id="finance-amount" value={form.amount} onChange={value => set('amount', value)} /></Field>}
          {editor.type === 'expense' && <>
            <Field label="Category" id="finance-category"><select id="finance-category" className="input-field" value={form.category} onChange={e => set('category', e.target.value)}>{FINANCE_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Expense date" id="finance-date"><input id="finance-date" type="date" min="1900-01-01" max="2099-12-31" required className="input-field" value={form.dateKey} onChange={e => set('dateKey', e.target.value)} /></Field>
            {!personal && <Field label="Paid by" id="finance-payer"><select id="finance-payer" required className="input-field" value={form.paidBy} onChange={e => set('paidBy', e.target.value)}>{members.map(member => <option key={member._id} value={member._id}>{member.name || 'Partner'}</option>)}</select></Field>}
          </>}
          {editor.type === 'goal' && <>
            <Field label="Target amount" id="finance-target"><Amount id="finance-target" value={form.target} onChange={value => set('target', value)} /></Field>
            {!item._id && <Field label="Already saved (optional)" id="finance-initial"><Amount id="finance-initial" value={form.initial} allowZero onChange={value => set('initial', value)} /></Field>}
            <Field label="Target date (optional)" id="finance-target-date"><input id="finance-target-date" type="date" min="1900-01-01" max="2099-12-31" className="input-field" value={form.targetDate} onChange={e => set('targetDate', e.target.value)} /></Field>
          </>}
          {editor.type === 'contribution' && <Field label="Record" id="finance-direction"><select id="finance-direction" className="input-field" value={form.direction} onChange={e => set('direction', e.target.value)}><option value="add">Add saved money</option><option value="remove">Remove from saved total</option></select></Field>}
        </div>
        {(error || serverError) && <p role="alert" className="rounded-xl p-3 bg-red-50 text-red-700 text-sm">{error || serverError}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button className="btn-secondary" type="button" disabled={busy} onClick={onCancel}>Cancel</button>
          <button className="btn-primary" disabled={busy} type="submit">{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </section>
  );
}

export default function Finance() {
  const { workspace, partner } = useWorkspace();
  const { user } = useAuth();
  const [selected, setSelected] = useState('shared');
  // Derive members from the authenticated workspace. A partner tab is only
  // available for a verified partner; its tracker is always read-only.
  const currentId = user?._id ? String(user._id) : '';
  const other = partner || workspace?.members?.find(m => String(m._id) !== currentId);
  const active = selected === 'partner' && !other?._id ? 'shared' : selected;
  const tabs = [
    { id: 'shared', label: 'Shared', Icon: UsersRound },
    { id: 'personal', label: 'My personal', Icon: UserRound },
    { id: 'partner', label: 'Partner personal', Icon: LockKeyhole, disabled: !other?._id },
  ];
  const onTabKey = (event, index) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const available = tabs.filter(t => !t.disabled);
    const position = available.findIndex(t => t.id === tabs[index].id);
    const next = event.key === 'Home' ? available[0] : event.key === 'End' ? available.at(-1)
      : available[(position + (event.key === 'ArrowRight' ? 1 : -1) + available.length) % available.length];
    setSelected(next.id);
    document.getElementById('finance-tab-' + next.id)?.focus();
  };
  const ownerId = active === 'partner' ? String(other._id) : currentId;
  // Keyed remount discards every prior ledger's results, editors and in-flight
  // refresh callback state immediately when the authenticated user or tab changes.
  return (
    <div className="space-y-5">
      <div className="card-base p-2 grid grid-cols-3 gap-1" role="tablist" aria-label="Finance trackers">
        {tabs.map(({id,label,Icon,disabled}, index) => (
          <button key={id} id={'finance-tab-' + id} role="tab" type="button" aria-selected={active === id} aria-controls="finance-panel" tabIndex={active === id ? 0 : -1} disabled={disabled} title={disabled ? 'Available after your partner joins' : undefined} onClick={() => setSelected(id)} onKeyDown={event => onTabKey(event, index)} className={'min-w-0 justify-center flex flex-col sm:flex-row gap-1.5 items-center rounded-xl px-1.5 sm:px-3 py-3 text-xs sm:text-sm font-semibold leading-tight text-center ' + (active === id ? 'bg-taupe text-white shadow-sm' : 'text-muted hover:bg-linen') + (disabled ? ' opacity-50 cursor-not-allowed' : '')}>
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" /><span>{label}</span>
          </button>
        ))}
      </div>
      <div id="finance-panel" role="tabpanel" aria-labelledby={'finance-tab-' + active}>
        <FinanceTracker key={[workspace?._id, currentId, active, ownerId].join(':')} mode={active} ownerId={ownerId} ownerName={other?.name || 'Your partner'} />
      </div>
    </div>
  );
}
function FinanceTracker({ mode, ownerId, ownerName }) {
  const { workspace, partner, socket } = useWorkspace();
  const { user } = useAuth();
  const personal = mode !== 'shared';
  const readOnly = mode === 'partner';
  const api = readOnly ? PartnerFinanceAPI : personal ? PersonalFinanceAPI : FinanceAPI;
  const members = (workspace?.members || [user, partner]).filter(m => m?._id);

  const memberName = id => members.find(m => String(m._id) === String(id))?.name || 'Member';
  const [month, setMonth] = useState(localDateKey().slice(0, 7));
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [editor, setEditor] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const sequence = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++sequence.current;
    try {
      const result = await api.get(month, page, ownerId);
      if (personal && (String(result.ownerId) !== String(ownerId) || result.canEdit !== !readOnly)) throw new Error('This tracker response did not match the selected member.');
      if (id === sequence.current) { setData(result); setLoadError(''); }
    } catch (err) {
      if (id === sequence.current) setLoadError(getErrorMessage(err, 'Could not load finances.'));
    } finally {
      if (id === sequence.current) setLoading(false);
    }
  }, [month, page, api, personal, ownerId, readOnly]);
  useEffect(() => {
    setLoading(true); refresh();
    return () => { sequence.current++; };
  }, [refresh]);
  useEffect(() => {
    let timer;
    const schedule = () => { clearTimeout(timer); timer = setTimeout(refresh, 200); };
    const eventName = personal ? 'finance:personal:changed' : 'finance:changed';
    const onChange = event => { if (!personal || String(event?.ownerId) === String(ownerId)) schedule(); };
    socket?.on(eventName, onChange);
    socket?.on('connect', schedule);
    window.addEventListener('focus', schedule);
    const interval = setInterval(() => { if (!document.hidden) schedule(); }, 60000);
    return () => { clearInterval(interval); clearTimeout(timer); socket?.off(eventName, onChange); socket?.off('connect', schedule); window.removeEventListener('focus', schedule); };
  }, [socket, refresh, personal, ownerId]);
  const current = data?.month === month && data?.page === page ? data : null;
  useEffect(() => {
    if (current && page > 1 && !current.expenses.length) setPage(p => p - 1);
  }, [current, page]);
  const budget = current?.budget;
  const spent = current?.spentPaise || 0;
  const savings = current?.goals || [];
  const totalSaved = savings.reduce((total, goal) => total + goal.savedPaise, 0);
  const edit = (type, item = null) => { if (readOnly) return; setError(''); setEditor({ type, item }); };
  const save = async payload => {
    if (readOnly || busy || !editor) return;
    setBusy(true); setError('');
    try {
      const { type, item } = editor;
      if (type === 'expense') await (item?._id ? api.updateExpense(item._id, payload) : api.createExpense(payload));
      else if (type === 'budget') await api.setBudget(month, payload.amountPaise);
      else if (type === 'goal') await (item?._id ? api.updateGoal(item._id, payload) : api.createGoal(payload));
      else await api.contribute(item._id, payload);
      setEditor(null);
      if (type === 'expense' && (payload.dateKey.slice(0, 7) !== month || page !== 1)) { setPage(1); setMonth(payload.dateKey.slice(0, 7)); }
      else await refresh();
    } catch (err) { setError(getErrorMessage(err, 'Could not save your changes.')); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    if (readOnly || !deleteTarget || busy) return;
    setBusy(true); setError('');
    try {
      if (deleteTarget.type === 'budget') await api.deleteBudget(month);
      else if (deleteTarget.type === 'expense') await api.deleteExpense(deleteTarget.item._id);
      else await api.deleteGoal(deleteTarget.item._id);
      setDeleteTarget(null); await refresh();
    } catch (err) { setError(getErrorMessage(err, 'Could not delete this record.')); }
    finally { setBusy(false); }
  };
  const requestDelete = (type, item) => { if (readOnly) return; setError(''); setDeleteTarget({ type, item }); };

  return (
    <div className="space-y-6">
      <section className="card-base p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-taupe-dark"><Wallet className="h-4 w-4" /> {personal ? 'Personal money' : 'Shared money'}</div>
            <h1 className="mt-2 font-serif text-2xl sm:text-3xl text-ink break-words">{readOnly ? ownerName + '’s personal tracker' : personal ? 'My personal tracker' : 'Plan and save together'}</h1>
            <p className="mt-2 text-sm text-muted">{readOnly ? 'View your partner’s individual spending, budget and savings. Only they can edit this tracker.' : personal ? 'Record your own spending, budget and savings separately. Your partner can view this tracker, but only you can edit it.' : 'Track shared spending and work towards savings goals.'} All entries are manual, in INR. No bank accounts or payments are connected.</p>
          </div>
          {readOnly ? <span className="inline-flex items-center gap-1.5 rounded-full bg-linen border border-sand px-3 py-1.5 text-xs font-semibold text-muted"><LockKeyhole className="h-3.5 w-3.5" /> Read-only</span> : <button onClick={() => edit('expense')} disabled={busy || Boolean(editor)} type="button" className="btn-primary w-full sm:w-auto"><Plus className="h-4 w-4" /> Add expense</button>}
        </div>
        <div className="mt-5 flex items-center flex-wrap gap-3">
          <label htmlFor="finance-month" className="text-sm font-medium text-ink">Month</label>
          <input id="finance-month" aria-label="Budget month" type="month" min="1900-01" max="2099-12" className="input-field !w-auto max-w-full" disabled={busy || Boolean(editor)} value={month} onChange={e => { if (/^(?:19|20)\d{2}-(?:0[1-9]|1[0-2])$/.test(e.target.value)) { setMonth(e.target.value); setPage(1); } }} />
          <button type="button" onClick={refresh} className="btn-secondary p-2" aria-label={personal ? "Refresh personal finances" : "Refresh shared finances"} title="Refresh"><RefreshCw className="h-4 w-4" /></button>
        </div>
      </section>
      {!readOnly && editor && <FinanceEditor key={editor.type + ':' + (editor.item?._id || 'new')} editor={editor} month={month} members={members} currentId={user?._id} personal={personal} busy={busy} serverError={error} onSave={save} onCancel={() => setEditor(null)} />}
      {loadError && <div role="alert" className="card-base p-4 text-sm text-red-700 flex flex-wrap gap-3 justify-between"><span>{loadError}</span><button type="button" className="btn-secondary" onClick={refresh}>Retry</button></div>}
      {!current && loading && <div className="card-base p-8 text-center text-muted" role="status">{personal ? "Loading personal finances…" : "Loading shared finances…"}</div>}
      {current && <>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[['Spent this month', formatRupees(spent), ReceiptText], ['Monthly budget', budget ? formatRupees(budget.amountPaise) : 'Not set', Wallet], ['Saved across goals', formatRupees(totalSaved), PiggyBank]].map(([label, value, Icon]) => (
            <section key={label} className="card-base p-4 sm:p-5 min-w-0"><div className="flex items-center gap-2 text-sm text-muted"><Icon className="h-4 w-4 shrink-0 text-taupe-dark" />{label}</div><p className="mt-2 font-serif text-xl sm:text-2xl text-ink break-words">{value}</p></section>
          ))}
        </div>
        <section className="card-base p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-serif text-xl">Monthly budget</h2>{!readOnly && <div className="flex gap-2"><button type="button" className="btn-secondary" disabled={Boolean(editor)} onClick={() => edit('budget', budget)}>{budget ? 'Edit budget' : 'Set budget'}</button>{budget && <button type="button" className="btn-secondary p-2" disabled={Boolean(editor)} aria-label="Remove budget" onClick={() => requestDelete('budget', budget)}><Trash2 className="h-4 w-4" /></button>}</div>}</div>
          {budget ? <>
            <div className="my-3 h-3 rounded-full bg-sand overflow-hidden" role="progressbar" aria-label="Monthly spending" aria-valuenow={Math.round(percentage(spent, budget.amountPaise))}><div className={'h-full rounded-full ' + (spent > budget.amountPaise ? 'bg-blush-dark' : 'bg-taupe')} style={{ width: percentage(spent, budget.amountPaise) + '%' }} /></div>
            <p className={'text-sm ' + (spent > budget.amountPaise ? 'text-red-700' : 'text-muted')}>{formatRupees(Math.abs(budget.amountPaise - spent))} {spent > budget.amountPaise ? 'over budget' : 'remaining'}</p>
          </> : <p className="mt-3 text-sm text-muted">{readOnly ? 'No budget set for this month.' : 'Set a spending limit to see how much you have left this month.'}</p>}
        </section>
        <div className="grid gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <section className="card-base p-5 sm:p-6 min-w-0">
            <h2 className="font-serif text-xl">Expenses</h2>
            {current.expenseCount === 0 ? <p className="mt-4 rounded-xl bg-linen p-5 text-sm text-muted text-center">{readOnly ? 'No expenses for this month.' : 'No expenses for this month. Add your first entry.'}</p> : <ul className="mt-3 divide-y divide-sand">{current.expenses.map(item => <li key={item._id} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"><div className="min-w-0"><p className="text-sm font-semibold text-ink break-words">{item.title}</p><p className="text-xs text-muted break-words">{item.category} · {item.dateKey} {!personal && ' · Paid by ' + memberName(item.paidBy)}</p></div><div className="flex justify-between sm:justify-end gap-3 items-center"><p className="text-sm font-semibold break-words">{formatRupees(item.amountPaise)}</p>{!readOnly && <><button type="button" className="rounded-lg p-2 hover:bg-linen" aria-label={'Edit expense ' + item.title} disabled={Boolean(editor)} onClick={() => edit('expense', item)}><Pencil className="h-4 w-4 text-taupe-dark" /></button><button type="button" className="rounded-lg p-2 hover:bg-linen" aria-label={'Delete expense ' + item.title} disabled={Boolean(editor)} onClick={() => requestDelete('expense', item)}><Trash2 className="h-4 w-4 text-blush-dark" /></button></>}</div></li>)}</ul>}
            {(current.expenseCount > current.pageSize || page > 1) && <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><button className="btn-secondary" disabled={Boolean(editor) || page <= 1} onClick={() => setPage(p => p - 1)}>Previous</button><span className="text-xs text-muted">Page {page} · {current.expenseCount} entries</span><button className="btn-secondary" disabled={Boolean(editor) || page * current.pageSize >= current.expenseCount} onClick={() => setPage(p => p + 1)}>Next</button></div>}
          </section>
          <section className="card-base p-5 sm:p-6 min-w-0"><h2 className="font-serif text-xl">Spending by category</h2>{current.categories.length === 0 ? <p className="mt-4 text-sm text-muted">A breakdown appears once you add expenses.</p> : <div className="mt-4 space-y-4">{current.categories.map(c => <div key={c.category}><div className="flex justify-between gap-2 text-xs"><span className="text-muted">{c.category}</span><span className="font-medium text-ink">{formatRupees(c.totalPaise)}</span></div><div className="h-2 mt-1 bg-sand rounded-full overflow-hidden"><div className="h-full bg-taupe rounded-full" style={{ width: percentage(c.totalPaise, spent) + '%' }} /></div></div>)}</div>}</section>
        </div>
        <section className="card-base p-5 sm:p-6">
          <div className="flex justify-between items-center flex-wrap gap-3"><div><h2 className="font-serif text-xl flex gap-2 items-center"><Target className="h-5 w-5 text-taupe-dark" /> Savings goals</h2><p className="text-sm text-muted mt-1">Keep track of progress towards something special.</p></div>{!readOnly && <button type="button" className="btn-primary" disabled={Boolean(editor)} onClick={() => edit('goal')}><Plus className="h-4 w-4" /> Add goal</button>}</div>
          {!savings.length && <p className="mt-4 rounded-xl bg-linen p-5 text-sm text-muted text-center">{readOnly ? 'No savings goals yet.' : personal ? 'Create a goal for a trip, future plan or purchase.' : 'Create a goal for a trip, future plan or shared purchase.'}</p>}
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {savings.map(goal => <article key={goal._id} className="border border-sand rounded-2xl p-4 min-w-0"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="font-serif text-lg break-words">{goal.title}</h3>{goal.targetDate && <p className="text-xs text-muted">Target · {goal.targetDate}</p>}</div>{!readOnly && <div className="flex shrink-0 gap-1"><button type="button" className="p-2 rounded-lg hover:bg-linen" aria-label={'Edit goal ' + goal.title} disabled={Boolean(editor)} onClick={() => edit('goal', goal)}><Pencil className="h-4 w-4 text-taupe-dark" /></button><button type="button" className="p-2 rounded-lg hover:bg-linen" aria-label={'Delete goal ' + goal.title} disabled={Boolean(editor)} onClick={() => requestDelete('goal', goal)}><Trash2 className="h-4 w-4 text-blush-dark" /></button></div>}</div><div className="mt-4 flex flex-wrap justify-between gap-2"><span className="text-sm font-semibold">{formatRupees(goal.savedPaise)} <span className="text-xs text-muted font-normal">of {formatRupees(goal.targetPaise)}</span></span><span className="text-xs text-taupe-dark font-semibold">{Math.round(percentage(goal.savedPaise, goal.targetPaise))}%</span></div><div className="h-2.5 rounded-full bg-sand overflow-hidden mt-2" role="progressbar" aria-label={goal.title + ' savings progress'} aria-valuenow={Math.round(percentage(goal.savedPaise, goal.targetPaise))}><div className="h-full bg-taupe rounded-full" style={{ width: percentage(goal.savedPaise, goal.targetPaise) + '%' }} /></div><p className="text-xs text-muted mt-2">{goal.savedPaise >= goal.targetPaise ? 'Goal reached!' : formatRupees(goal.targetPaise - goal.savedPaise) + ' to reach your goal'}</p>{!readOnly && <button type="button" className="btn-secondary mt-3 w-full" disabled={Boolean(editor)} onClick={() => edit('contribution', goal)}><Plus className="h-4 w-4" /> Update progress</button>}</article>)}
          </div>
        </section>
      </>}
      {!readOnly && deleteTarget && <ConfirmModal isOpen title={'Remove ' + headings[deleteTarget.type] + '?'} message={error || 'This removes the selected record. Your other data will not be affected.'} loading={busy} onConfirm={remove} onCancel={() => setDeleteTarget(null)} />}
    </div>
  );
}
