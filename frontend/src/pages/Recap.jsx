import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, CalendarDays, CheckCircle2, Flame, Heart, RefreshCw, Sparkles, Target,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { RecapAPI } from '../services/RecapAPI';
import { getErrorMessage } from '../services/AxiosConfig';
import { formatShortDate } from '../utils/dateUtils';

const dateLabel = (key) => formatShortDate(key);
const weekday = (key) => new Date(key + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');

function Metric({ label, value, Icon, tint = 'bg-linen' }) {
  return (
    <div className="card-base min-w-0 p-4 sm:p-5">
      <div className={`mb-3 inline-flex items-center justify-center rounded-xl p-2.5 ${tint}`}>
        <Icon className="h-5 w-5 text-taupe-dark" aria-hidden="true" />
      </div>
      <p className="font-serif text-3xl text-ink">{value}</p>
      <p className="mt-1 break-words text-sm text-muted">{label}</p>
    </div>
  );
}

function CardHeading({ title, subtitle, icon: Icon, link, linkLabel }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="flex items-center gap-2 font-serif text-xl text-ink">
          {Icon && <Icon className="h-5 w-5 shrink-0 text-taupe-dark" aria-hidden="true" />}
          {title}
        </h3>
        {subtitle && <p className="mt-1 text-xs leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {link && <Link to={link} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-taupe-dark hover:bg-linen focus-visible:outline focus-visible:outline-2 focus-visible:outline-taupe">{linkLabel}<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>}
    </div>
  );
}

function Momentum({ days }) {
  const maximum = Math.max(1, ...days.flatMap(d => [d.tasks, d.checkIns]));
  return (
    <section className="card-base min-w-0 p-4 sm:p-6">
      <CardHeading title="Your shared rhythm" subtitle="Daily completed tasks and habit check-ins, counted separately." icon={Heart} />
      <div className="mb-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">
        <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm bg-[#B69C7C]" /> Tasks</span>
        <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm bg-[#D9A8AE]" /> Habit check-ins</span>
      </div>
      <div className="grid grid-cols-7 gap-1.5 sm:gap-4" aria-label="Daily totals">
        {days.map(d => (
          <div key={d.dateKey} className="min-w-0 text-center" aria-label={dateLabel(d.dateKey) + ': ' + plural(d.tasks, 'task') + ', ' + plural(d.checkIns, 'check-in')}>
            <div className="flex h-28 items-end justify-center gap-1 border-b border-sand pb-1" aria-hidden="true">
              <span className="w-3 max-w-[40%] rounded-t-md bg-[#B69C7C] sm:w-7" style={{ height: d.tasks ? `${100 * d.tasks / maximum}%` : '2px' }} />
              <span className="w-3 max-w-[40%] rounded-t-md bg-[#D9A8AE] sm:w-7" style={{ height: d.checkIns ? `${100 * d.checkIns / maximum}%` : '2px' }} />
            </div>
            <div className="mt-2 text-[10px] font-medium text-ink sm:text-xs">{weekday(d.dateKey)}</div>
            <div className="flex justify-center gap-1 text-[10px] text-muted sm:gap-2 sm:text-xs" aria-hidden="true"><span>{d.tasks}</span><span>·</span><span>{d.checkIns}</span></div>
          </div>
        ))}
      </div>
    </section>
  );
}

function WinList({ items, total, kind }) {
  if (!total) return <p className="rounded-xl bg-linen/60 p-3 text-sm text-muted">No recorded {kind} completions this period.</p>;
  return (
    <div>
      <ul className="divide-y divide-sand/70">
        {items.map(item => (
          <li key={item.id} className="flex min-w-0 items-start gap-3 py-3">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#56745F]" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-medium text-ink">{item.title}</p>
              <p className="mt-1 text-xs text-muted">{[item.actor, dateLabel(item.dateKey)].filter(Boolean).join(' · ')}</p>
            </div>
          </li>
        ))}
      </ul>
      {total > items.length && <p className="mt-2 text-xs text-muted">+{total - items.length} more {kind} completions</p>}
    </div>
  );
}

function PlanList({ items, total, kind }) {
  return (
    <div>
      {!total ? <p className="rounded-xl bg-linen/60 p-3 text-sm text-muted">Nothing scheduled here for this period.</p> : (
        <ul className="divide-y divide-sand/70">
          {items.map(item => (
            <li key={item.id} className="flex min-w-0 items-start justify-between gap-2 py-3">
              <div className="min-w-0">
                <p className="break-words text-sm font-medium text-ink">{item.title}</p>
                <p className="mt-1 break-words text-xs text-muted">
                  {kind === 'event' && item.dateKey !== item.endKey
                    ? `${dateLabel(item.dateKey)} – ${dateLabel(item.endKey)}`
                    : dateLabel(item.dateKey)}
                  {kind === 'goal' && Number.isFinite(item.progress) ? ` · ${item.progress}% progress` : ''}
                </p>
              </div>
              {item.overdue && <span className="shrink-0 rounded-lg bg-[#F9E7E5] px-2 py-1 text-[10px] font-medium text-[#853D45]">Overdue</span>}
            </li>
          ))}
        </ul>
      )}
      {total > items.length && <p className="mt-2 text-xs text-muted">+{total - items.length} more in the full list</p>}
    </div>
  );
}

export default function Recap() {
  const { workspace, socket } = useWorkspace();
  const workspaceId = workspace?._id || '';
  const [revision, setRevision] = useState(0);
  const [snapshot, setSnapshot] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const timer = useRef(null);
  const refresh = useCallback(() => setRevision(r => r + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    RecapAPI.getWeeklyRecap(controller.signal)
      .then(data => { if (!controller.signal.aborted) setSnapshot({ workspaceId, data }); })
      .catch(err => { if (!controller.signal.aborted) setError(getErrorMessage(err, 'Could not load the weekly recap.')); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [workspaceId, revision]);

  useEffect(() => {
    const schedule = () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(refresh, 300);
    };
    const events = ['activity:created','task:created','task:updated','task:deleted','habit:created','habit:updated','habit:deleted','habit:checked-in','habit:checked_in','event:created','event:updated','event:deleted','goal:created','goal:updated','goal:deleted','connect'];
    const visible = () => { if (document.visibilityState === 'visible') schedule(); };
    for (const name of events) socket?.on(name, schedule);
    document.addEventListener('visibilitychange', visible);
    return () => {
      clearTimeout(timer.current);
      for (const name of events) socket?.off(name, schedule);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [socket, refresh]);

  const report = snapshot?.workspaceId === workspaceId ? snapshot.data : null;
  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      <section className="card-base overflow-hidden p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-linen px-3 py-1 text-xs font-medium text-taupe-dark"><Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Small steps, shared wins</p>
            <h2 className="font-serif text-3xl text-ink sm:text-4xl">Our weekly recap</h2>
            <p className="mt-2 text-sm text-muted">
              {report ? dateLabel(report.period.start) + ' – ' + dateLabel(report.period.end) : 'The last seven days together'}
            </p>
            <p className="mt-1 text-xs text-muted">Celebrate what you did together, then make space for what comes next.</p>
          </div>
          <button type="button" onClick={refresh} disabled={loading} className="btn-secondary gap-2 text-xs">
            <RefreshCw className={`h-4 w-4 ${loading ? 'motion-safe:animate-spin' : ''}`} aria-hidden="true" /> Refresh
          </button>
        </div>
      </section>

      {error && <section role="alert" className="card-base border-[#D9A8AE] p-4 text-sm text-ink"><p>{error}</p><button type="button" className="btn-secondary mt-3 text-xs" onClick={refresh}>Try again</button></section>}
      {!report ? (
        loading ? <div className="card-base p-6 text-center text-sm text-muted" role="status">Putting the week together…</div> : null
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4">
            <Metric label="Tasks completed" value={report.summary.tasksCompleted} Icon={CheckCircle2} />
            <Metric label="Habit check-ins" value={report.summary.habitCheckIns} Icon={Flame} tint="bg-[#F9E7E5]" />
            <Metric label="Goal milestones" value={report.summary.goalMilestones} Icon={Target} />
            <Metric label="Upcoming & open plans" value={report.summary.plannedItems} Icon={CalendarDays} tint="bg-[#F9E7E5]" />
          </div>
          <div className="grid min-w-0 gap-5 xl:grid-cols-[1.5fr_1fr]">
            <Momentum days={report.daily} />
            <section className="card-base min-w-0 p-4 sm:p-6">
              <CardHeading title="Together, not against each other" subtitle="See each person's recorded contributions." icon={Heart} />
              <div className="space-y-3">
                {report.contributions.map(person => (
                  <div key={person.userId} className="min-w-0 rounded-2xl bg-linen/50 p-4">
                    <p className="break-words text-sm font-medium text-ink">{person.name}</p>
                    <p className="mt-2 text-xs text-muted">{plural(person.tasks, 'completed task')} · {plural(person.checkIns, 'check-in')}</p>
                  </div>
                ))}
                {!report.contributions.length && <p className="text-sm text-muted">No member contributions available yet.</p>}
              </div>
            </section>
          </div>

          <div className="grid min-w-0 gap-5 lg:grid-cols-2">
            <section className="card-base min-w-0 p-4 sm:p-6">
              <CardHeading title="Little wins" icon={CheckCircle2} link="/tasks" linkLabel="Open tasks" subtitle="Unique completed tasks recorded for this week." />
              <WinList items={report.wins.tasks} total={report.summary.tasksCompleted} kind="task" />
            </section>
            <section className="card-base min-w-0 p-4 sm:p-6">
              <CardHeading title="Milestones achieved" icon={Target} link="/goals" linkLabel="Open goals" subtitle="Goal completion moments recorded in the activity timeline." />
              <WinList items={report.wins.goals} total={report.summary.goalMilestones} kind="goal" />
            </section>
          </div>

          <section className="card-base p-4 sm:p-6">
            <CardHeading title="Keep the streak going" subtitle="Active habit streaks at the end of this report." icon={Flame} link="/habits" linkLabel="Open habits" />
            {report.streaks.items.length ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {report.streaks.items.map(item => (
                  <div key={item.habitId + ':' + item.userId} className="flex min-w-0 items-center justify-between gap-2 rounded-2xl border border-sand p-3">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-medium text-ink">{item.title}</p>
                      <p className="mt-1 break-words text-xs text-muted">{item.name}</p>
                    </div>
                    <span className="shrink-0 rounded-xl bg-[#F9E7E5] px-2.5 py-2 text-sm font-medium text-ink">{plural(item.count, item.unit)}</span>
                  </div>
                ))}
              </div>
            ) : <p className="rounded-xl bg-linen/60 p-3 text-sm text-muted">Start a habit check-in to build your first streak together.</p>}
            {report.streaks.total > report.streaks.items.length && <p className="mt-3 text-xs text-muted">Showing {report.streaks.items.length} of {report.streaks.total} streaks.</p>}
          </section>

          <section className="card-base p-4 sm:p-6">
            <CardHeading title="Plan the next seven days" subtitle={`${dateLabel(report.plan.start)} – ${dateLabel(report.plan.end)} · includes unfinished tasks and active goals due today or earlier.`} icon={CalendarDays} />
            <div className="grid min-w-0 gap-5 lg:grid-cols-3">
              <div className="min-w-0 rounded-2xl border border-sand p-3 sm:p-4">
                <CardHeading title="Tasks" link="/tasks" linkLabel="View" />
                <PlanList total={report.plan.totalTasks} items={report.plan.tasks} kind="task" />
              </div>
              <div className="min-w-0 rounded-2xl border border-sand p-3 sm:p-4">
                <CardHeading title="Events" link="/calendar" linkLabel="View" />
                <PlanList total={report.plan.totalEvents} items={report.plan.events} kind="event" />
              </div>
              <div className="min-w-0 rounded-2xl border border-sand p-3 sm:p-4">
                <CardHeading title="Goals" link="/goals" linkLabel="View" />
                <PlanList total={report.plan.totalGoals} items={report.plan.goals} kind="goal" />
              </div>
            </div>
          </section>
          <p className="px-1 text-xs leading-relaxed text-muted">
            Based on available workspace records ({report.period.timeZone}). Completions are counted once per item, even if reopened later. Completed task records expire after seven days; retained completion activities preserve recorded wins. Missing or removed history cannot be reconstructed. Plans reflect current open records.
          </p>
        </>
      )}
    </div>
  );
}
