import { Bell, LogOut, Menu } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import Avatar from './Avatar';
import { useAuth } from '../hooks/useAuth';
import { useWorkspace } from '../context/WorkspaceContext';

export default function Header({ onOpenMobileMenu, title }) {
  const { user, logout } = useAuth();
  const { workspace, partner } = useWorkspace();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Signed out');
      navigate('/login');
    } catch {
      toast.error('Could not sign out');
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-sand bg-linen/90 backdrop-blur-md">
      <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open menu"
            className="rounded-xl border border-sand bg-surface p-2 text-ink hover:bg-taupe-light/50 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate font-serif text-xl sm:text-2xl text-ink">
              {title}
            </h1>
            {workspace && (
              <p className="hidden sm:block truncate text-xs text-muted">
                {workspace.name}
                {partner ? ` · ${user?.name} & ${partner.name}` : ' · 1 of 2 members'}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            to="/activity"
            title="Notifications & Activity"
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-sand bg-surface text-muted hover:text-ink hover:border-taupe/50 transition-colors"
          >
            <Bell className="h-4 w-4" />
          </Link>

          <Link
            to="/profile"
            className="flex items-center gap-2.5 rounded-xl border border-sand bg-surface px-2.5 py-1.5 hover:border-taupe/50 transition-colors"
          >
            <Avatar name={user?.name} src={user?.avatar} size="xs" />
            <span className="hidden md:inline text-sm font-medium text-ink">
              {user?.name?.split(' ')[0]}
            </span>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="flex h-10 items-center gap-2 rounded-xl border border-sand bg-surface px-3 text-xs font-medium text-muted hover:text-ink hover:border-taupe/50 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
