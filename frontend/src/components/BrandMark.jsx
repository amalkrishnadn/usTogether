import { Heart } from 'lucide-react';
import { newYearSeason } from '../utils/newYearSeason';

export default function BrandMark({ size = 'md', showWordmark = true }) {
  const sizes = {
    sm: 'h-8 w-8 rounded-xl',
    md: 'h-10 w-10 rounded-xl',
    lg: 'h-12 w-12 rounded-2xl',
  };

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div
        className={`${sizes[size]} relative flex items-center justify-center bg-taupe-light border border-sand shadow-soft`}
      >
        <Heart
          className="h-4 w-4 text-taupe-dark"
          strokeWidth={2}
          fill="#D9A8AE"
          fillOpacity={0.35}
        />
        {newYearSeason() && <span className="new-year-brand-spark" aria-hidden="true">✦</span>}
      </div>
      {showWordmark && (
        <div className="flex flex-col">
          <span className="font-serif text-xl leading-none text-ink tracking-tight">
            UsTogether
          </span>
          <span className="text-[11px] uppercase tracking-[0.14em] text-muted mt-0.5">
            Shared Space
          </span>
        </div>
      )}
    </div>
  );
}
