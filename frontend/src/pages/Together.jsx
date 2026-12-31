import { useSearchParams } from 'react-router-dom';
import { CalendarHeart, HeartHandshake } from 'lucide-react';
import CheckinPanel from '../components/together/CheckinPanel';
import MemoryPanel from '../components/together/MemoryPanel';
import { useAuth } from '../hooks/useAuth';

const tabs = [
  { key: 'checkins', label: 'Daily check-ins', icon: HeartHandshake },
  { key: 'memories', label: 'Memories', icon: CalendarHeart },
];

export default function Together() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const active = searchParams.get('tab') === 'memories' ? 'memories' : 'checkins';
  return <div className="max-w-4xl space-y-5">
    <section className="card-base p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <div className="h-12 w-12 rounded-2xl bg-blush-light border border-blush/40 grid place-items-center shrink-0">
          <HeartHandshake className="h-6 w-6 text-[#955864]" aria-hidden="true" />
        </div>
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl text-ink">Together</h2>
          <p className="text-sm text-muted mt-0.5">Make room for each other and the moments you share.</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 mt-5 pt-4 border-t border-sand">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button type="button" key={key} aria-pressed={active === key} onClick={() => setSearchParams({ tab: key })}
            className={`inline-flex gap-2 items-center rounded-xl border px-3.5 py-2.5 font-medium text-sm transition-colors ${active === key ? 'border-taupe bg-taupe-light text-ink' : 'border-sand text-muted hover:bg-linen'}`}>
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{label}
          </button>
        ))}
      </div>
    </section>
    {active === 'memories' ? <MemoryPanel key={user?._id} /> : <CheckinPanel key={user?._id} />}
  </div>;
}
