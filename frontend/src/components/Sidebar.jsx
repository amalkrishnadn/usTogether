import { NavLink, useLocation } from 'react-router-dom';
import {
  Activity,
  CalendarDays,
  CheckSquare,
  Heart,
  HeartHandshake,
  Wallet,
  ShoppingCart,
  CalendarCheck,
  LayoutDashboard,
  Settings,
  Target,
} from 'lucide-react';
import BrandMark from './BrandMark';
import Avatar from './Avatar';
import { NAV_ITEMS } from '../utils/constants';
import { useAuth } from '../hooks/useAuth';
import { useWorkspace } from '../context/WorkspaceContext';

const ICON_MAP = {
  LayoutDashboard,
  CheckSquare,
  CalendarDays,
  Target,
  HeartHandshake,
  Heart,
  Wallet,
  ShoppingCart,
  CalendarCheck,
  Activity,
  Settings,
};

export default function Sidebar({ onNavigate }) {
  const { user } = useAuth();
  const { workspace, partner, unreadBySection = {} } = useWorkspace();
  const location = useLocation();

  return (
    <aside className="flex min-h-0 h-full w-64 flex-col overflow-hidden border-r border-sand bg-surface px-4 py-6">
      <div className="px-2">
        <BrandMark />
      </div>

      {/* Workspace summary pill */}
      {workspace && (
        <div className="mt-5 shrink-0 rounded-2xl border border-sand bg-linen/80 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs font-semibold uppercase tracking-wider text-muted">
              Workspace
            </span>
            <Heart
              className="h-3.5 w-3.5 text-blush-dark shrink-0"
              fill="#D9A8AE"
              fillOpacity={0.45}
            />
          </div>
          <p className="mt-1 truncate font-serif text-base text-ink">
            {workspace.name}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <div className="flex -space-x-2">
              <Avatar name={user?.name} src={user?.avatar} size="xs" />
              {partner ? (
                <Avatar
                  name={partner.name}
                  src={partner.avatar}
                  size="xs"
                  tone="blush"
                />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-full border border-dashed border-taupe bg-surface text-[10px] font-medium text-muted">
                  +1
                </div>
              )}
            </div>
            <span className="truncate text-xs text-muted">
              {partner ? `${user?.name?.split(' ')[0]} & ${partner.name.split(' ')[0]}` : 'Waiting for partner'}
            </span>
          </div>
        </div>
      )}

      {/* Navigation links */}
      <nav className="mt-5 flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-1 pr-1">
        {NAV_ITEMS.map((item) => {
          const Icon = ICON_MAP[item.icon] || LayoutDashboard;
          const habitActive = item.path === '/goals' && location.pathname === '/habits';
          const count = (location.pathname === item.path || habitActive) ? 0 : (unreadBySection[item.path] || 0);
          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 ${
                  (isActive || habitActive)
                    ? 'bg-taupe-light text-ink shadow-soft'
                    : 'text-muted hover:bg-linen hover:text-ink'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      (isActive || habitActive) ? 'text-taupe-dark' : 'text-muted'
                    }`}
                    strokeWidth={1.85}
                  />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {count > 0 && (
                    <span className="ml-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#955864] px-1.5 text-[10px] font-bold text-white" aria-label={`${count} unread ${item.label} notifications`}>
                      {count > 99 ? '99+' : count}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom user profile card */}
      {user && (
        <NavLink
          to="/profile"
          onClick={onNavigate}
          className={({ isActive }) =>
            `mt-4 shrink-0 flex items-center gap-3 rounded-2xl border p-3 transition-all duration-150 ${
              isActive
                ? 'border-taupe bg-taupe-light/60'
                : 'border-sand bg-linen/50 hover:border-taupe/50'
            }`
          }
        >
          <Avatar name={user.name} src={user.avatar} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ink">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
        </NavLink>
      )}
    </aside>
  );
}
