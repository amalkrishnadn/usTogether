import { format } from 'date-fns';
import { Clock, MapPin, Pencil, Trash2 } from 'lucide-react';
import Avatar from './Avatar';

const CATEGORY_STYLES = {
  Date: 'bg-blush-light text-ink border-blush/50',
  Personal: 'bg-taupe-light text-ink border-sand',
  Work: 'bg-linen text-ink border-sand',
  Fitness: 'bg-taupe-light/60 text-ink border-sand',
  Other: 'bg-linen text-muted border-sand',
};

export default function EventCard({ event, onEdit, onDeleteRequest }) {
  const start = new Date(event.startDate);
  const end = new Date(event.endDate);
  const sameDay = format(start, 'yyyy-MM-dd') === format(end, 'yyyy-MM-dd');

  const timeRange = event.allDay
    ? 'All day'
    : sameDay
    ? `${format(start, 'h:mm a')} – ${format(end, 'h:mm a')}`
    : `${format(start, 'MMM d, h:mm a')} – ${format(end, 'MMM d, h:mm a')}`;

  return (
    <article className="card-interactive p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`badge-soft border ${
                CATEGORY_STYLES[event.category] || CATEGORY_STYLES.Other
              }`}
            >
              {event.category}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-muted">
              <Clock className="h-3.5 w-3.5" />
              {sameDay ? `${format(start, 'MMM d')} · ${timeRange}` : timeRange}
            </span>
          </div>

          <h3
            onClick={() => onEdit(event)}
            className="mt-2 cursor-pointer font-serif text-lg text-ink hover:text-taupe-dark transition-colors"
          >
            {event.title}
          </h3>

          {event.description && (
            <p className="mt-1 line-clamp-2 text-sm text-muted">
              {event.description}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-sand/60">
            <div className="flex items-center gap-2">
              <div className="flex -space-x-1.5">
                {(event.participants || []).map((p, idx) => (
                  <Avatar
                    key={p._id}
                    name={p.name}
                    src={p.avatar}
                    size="xs"
                    tone={idx === 1 ? 'blush' : 'taupe'}
                  />
                ))}
              </div>
              <span className="text-xs text-muted">
                {(event.participants || []).length >= 2
                  ? 'Both'
                  : event.participants?.[0]?.name?.split(' ')[0] || 'Member'}
              </span>
            </div>

            {event.location && (
              <span className="inline-flex items-center gap-1 text-xs text-muted">
                <MapPin className="h-3.5 w-3.5 text-taupe-dark" />
                {event.location}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onEdit(event)}
            aria-label="Edit event"
            className="rounded-lg p-1.5 text-muted hover:bg-linen hover:text-ink"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteRequest(event)}
            aria-label="Delete event"
            className="rounded-lg p-1.5 text-muted hover:bg-blush-light hover:text-blush-dark"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
