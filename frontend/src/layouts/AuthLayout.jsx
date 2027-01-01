import { Heart } from 'lucide-react';
import BrandMark from '../components/BrandMark';
import NewYearWelcome from '../components/NewYearWelcome';
import InstallAppCard from '../components/InstallAppCard';

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <main className="min-h-screen bg-linen flex flex-col lg:flex-row">
      {/* Editorial left panel on desktop */}
      <div className="hidden lg:flex lg:w-[44%] flex-col justify-between border-r border-sand bg-surface p-12">
        <BrandMark size="lg" />

        <div className="max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-sand bg-linen px-3.5 py-1.5 text-xs font-medium text-muted">
            <Heart className="h-3.5 w-3.5 text-blush-dark" fill="#D9A8AE" fillOpacity={0.45} />
            Built exclusively for two
          </div>
          <h1 className="font-serif text-4xl leading-[1.15] text-ink">
            A calm, shared home for your plans, goals, and everyday life.
          </h1>
          <p className="text-sm leading-relaxed text-muted">
            UsTogether keeps both partners aligned without noise — shared tasks,
            calendars, habits, and meaningful notes in one private workspace.
          </p>
        </div>

        <div className="border-t border-sand pt-6 flex items-center justify-between text-xs text-muted">
          <span>Private by design · Maximum two members</span>
          <span>UsTogether</span>
        </div>
      </div>

      {/* Main auth form panel */}
      <div className="flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8">
        <div className="mb-8 lg:hidden">
          <BrandMark size="md" />
        </div>

        <div className="w-full max-w-md space-y-4">
          <NewYearWelcome compact />
          <div className="card-base p-7 sm:p-9 shadow-card">
            <div className="mb-7">
              <h2 className="font-serif text-3xl text-ink">{title}</h2>
              {subtitle && (
                <p className="mt-2 text-sm leading-relaxed text-muted">{subtitle}</p>
              )}
            </div>
            {children}
          </div>
          <InstallAppCard compact />
        </div>
      </div>
    </main>
  );
}
