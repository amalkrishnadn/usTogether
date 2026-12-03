import { Users } from 'lucide-react';
import Avatar from './Avatar';

export function getScopeFromMemberIds(memberIds = [], user, partner) {
  const ids = memberIds.map((m) => (typeof m === 'string' ? m : m?._id)).filter(Boolean);
  const hasMe = user && ids.includes(user._id);
  const hasPartner = partner && ids.includes(partner._id);
  if (hasMe && hasPartner) return 'both';
  if (hasPartner && !hasMe) return 'partner';
  return 'me';
}

export function resolveMemberIdsFromScope(scope, user, partner) {
  if (scope === 'partner' && partner) return [partner._id];
  if (scope === 'both' && partner && user) return [user._id, partner._id];
  return user ? [user._id] : [];
}

export default function MemberSelector({
  label = 'Assigned to',
  value = 'me',
  onChange,
  user,
  partner,
}) {
  return (
    <div>
      <span className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted">
        {label}
      </span>
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => onChange('me')}
          className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-all ${
            value === 'me'
              ? 'border-taupe bg-taupe-light text-ink shadow-soft'
              : 'border-sand bg-linen/50 text-muted hover:text-ink'
          }`}
        >
          <Avatar name={user?.name} src={user?.avatar} size="xs" />
          <span className="truncate">Myself</span>
        </button>

        <button
          type="button"
          disabled={!partner}
          onClick={() => onChange('partner')}
          title={partner ? `Select ${partner.name}` : 'Waiting for your partner to join'}
          className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-all disabled:opacity-45 disabled:cursor-not-allowed ${
            value === 'partner'
              ? 'border-taupe bg-taupe-light text-ink shadow-soft'
              : 'border-sand bg-linen/50 text-muted hover:text-ink'
          }`}
        >
          {partner ? (
            <Avatar
              name={partner.name}
              src={partner.avatar}
              size="xs"
              tone="blush"
            />
          ) : (
            <Users className="h-3.5 w-3.5" />
          )}
          <span className="truncate">
            {partner ? partner.name.split(' ')[0] : 'Partner'}
          </span>
        </button>

        <button
          type="button"
          disabled={!partner}
          onClick={() => onChange('both')}
          title={partner ? 'Select both partners' : 'Waiting for your partner to join'}
          className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-all disabled:opacity-45 disabled:cursor-not-allowed ${
            value === 'both'
              ? 'border-taupe bg-taupe-light text-ink shadow-soft'
              : 'border-sand bg-linen/50 text-muted hover:text-ink'
          }`}
        >
          <Users className="h-3.5 w-3.5 text-taupe-dark" />
          <span>Both</span>
        </button>
      </div>
    </div>
  );
}
