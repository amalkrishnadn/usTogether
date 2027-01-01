import NewYearWelcome from './NewYearWelcome';

export function SkeletonBlock({ className = '' }) {
  return (
    <div
      className={`animate-pulse rounded-xl bg-sand/60 ${className}`}
      aria-hidden="true"
    />
  );
}

export function PageLoadingSkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading UsTogether" className="min-h-screen bg-linen p-6 md:p-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <NewYearWelcome loading />
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <SkeletonBlock className="h-7 w-36 sm:w-56" />
            <SkeletonBlock className="h-4 w-40" />
          </div>
          <SkeletonBlock className="h-10 w-20 sm:w-32" />
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <SkeletonBlock className="h-36 w-full rounded-2xl" />
          <SkeletonBlock className="h-36 w-full rounded-2xl" />
          <SkeletonBlock className="h-36 w-full rounded-2xl" />
        </div>
        <SkeletonBlock className="h-64 w-full rounded-2xl" />
      </div>
    </main>
  );
}
