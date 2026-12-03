import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  Check,
  CheckSquare,
  Copy,
  Heart,
  Link2,
  RefreshCw,
  Sparkles,
  Target,
  UserPlus,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Avatar from '../components/Avatar';
import EmptyState from '../components/EmptyState';
import { useAuth } from '../hooks/useAuth';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatFullDate, formatShortDate, getTimeGreeting } from '../utils/dateUtils';
import { getErrorMessage } from '../services/AxiosConfig';

export default function Dashboard() {
  const { user } = useAuth();
  const { workspace, partner, generateInvite } = useWorkspace();
  const [copiedType, setCopiedType] = useState('');
  const [regenerating, setRegenerating] = useState(false);

  const greetingNames = partner
    ? `${user?.name?.split(' ')[0]} & ${partner.name.split(' ')[0]}`
    : user?.name?.split(' ')[0] || 'there';

  const inviteLink = workspace?.inviteCode
    ? `${window.location.origin}/register?invite=${workspace.inviteCode}`
    : '';

  const copyText = async (text, type) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      toast.success(
        type === 'code' ? 'Invitation code copied' : 'Invitation link copied'
      );
      setTimeout(() => setCopiedType(''), 2000);
    } catch {
      toast.error('Could not copy to clipboard');
    }
  };

  const handleRegenerateInvite = async () => {
    setRegenerating(true);
    try {
      await generateInvite();
      toast.success('Fresh invitation code generated');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not regenerate invite code'));
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Greeting header card */}
      <section className="card-base p-6 sm:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">
              {formatFullDate()}
            </p>
            <h2 className="mt-2 font-serif text-3xl sm:text-4xl text-ink">
              {getTimeGreeting()}, {greetingNames}
            </h2>
            <p className="mt-2 max-w-xl text-sm text-muted">
              {workspace?.description ||
                'Your shared space is ready. Keep daily tasks, plans, and goals aligned in one calm place.'}
            </p>
          </div>

          {/* Both members display */}
          <div className="flex items-center gap-4 rounded-2xl border border-sand bg-linen/70 px-4 py-3">
            <div className="flex -space-x-2.5">
              <Avatar name={user?.name} src={user?.avatar} size="md" />
              {partner ? (
                <Avatar
                  name={partner.name}
                  src={partner.avatar}
                  size="md"
                  tone="blush"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-dashed border-taupe bg-surface text-xs font-medium text-muted">
                  +1
                </div>
              )}
            </div>
            <div>
              <p className="text-sm font-medium text-ink">
                {workspace?.name || 'Our Workspace'}
              </p>
              <p className="text-xs text-muted">
                {partner
                  ? '2 of 2 members active'
                  : 'Waiting for your partner to join'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Partner invitation card when workspace has 1 member */}
      {!partner && (
        <section className="card-base border-taupe/40 bg-surface p-6 sm:p-7">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-taupe-dark">
                <UserPlus className="h-4 w-4" />
                Invite your partner
              </div>
              <h3 className="font-serif text-2xl text-ink">
                Share your private invitation
              </h3>
              <p className="max-w-xl text-sm text-muted">
                This single-use code lets your partner join{' '}
                <strong className="text-ink">{workspace?.name}</strong> with
                equal permissions.
                {workspace?.inviteCodeExpiresAt &&
                  ` Expires ${formatShortDate(workspace.inviteCodeExpiresAt)}.`}
              </p>
            </div>

            {workspace?.inviteCode ? (
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="rounded-xl border border-sand bg-linen px-4 py-2.5 font-mono text-base font-semibold tracking-[0.18em] text-ink text-center">
                  {workspace.inviteCode}
                </div>
                <button
                  type="button"
                  onClick={() => copyText(workspace.inviteCode, 'code')}
                  className="btn-secondary"
                >
                  {copiedType === 'code' ? (
                    <Check className="h-4 w-4 text-taupe-dark" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  Copy code
                </button>
                <button
                  type="button"
                  onClick={() => copyText(inviteLink, 'link')}
                  className="btn-primary"
                >
                  {copiedType === 'link' ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Link2 className="h-4 w-4" />
                  )}
                  Copy invite link
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleRegenerateInvite}
                disabled={regenerating}
                className="btn-primary"
              >
                <RefreshCw
                  className={`h-4 w-4 ${regenerating ? 'animate-spin' : ''}`}
                />
                Generate invitation code
              </button>
            )}
          </div>
        </section>
      )}

      {/* Workspace summary metrics (live state, zero hardcoded fake data) */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="card-base p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-muted">
              Workspace Access
            </span>
            <Heart
              className="h-4 w-4 text-blush-dark"
              fill="#D9A8AE"
              fillOpacity={0.4}
            />
          </div>
          <p className="mt-3 font-serif text-2xl text-ink">
            {workspace?.members?.length || 1} / 2 Members
          </p>
          <p className="mt-1 text-xs text-muted">
            Equal permissions enabled for both partners
          </p>
        </div>

        <Link to="/tasks" className="card-interactive block p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-muted">
              Shared Tasks
            </span>
            <CheckSquare className="h-4 w-4 text-taupe-dark" />
          </div>
          <p className="mt-3 font-serif text-2xl text-ink">Active</p>
          <p className="mt-1 text-xs text-muted">
            Create, assign, and manage shared tasks
          </p>
        </Link>

        <div className="card-base p-5 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-muted">
              Calendar & Goals
            </span>
            <CalendarDays className="h-4 w-4 text-taupe-dark" />
          </div>
          <p className="mt-3 font-serif text-2xl text-ink">Ready</p>
          <p className="mt-1 text-xs text-muted">
            Events, goals & habits unlock in Phase 4
          </p>
        </div>
      </section>

      {/* Clean empty state until tasks/events are implemented */}
      <EmptyState
        icon={Sparkles}
        title="Your private foundation is live"
        description="Authentication, HTTP-only sessions, and your two-person workspace are connected to MongoDB. You can manage your profile or workspace settings anytime."
        action={
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link to="/tasks" className="btn-primary">
              <CheckSquare className="h-4 w-4" />
              Open Tasks
            </Link>
            <Link to="/settings" className="btn-secondary">
              <Target className="h-4 w-4" />
              Workspace settings
            </Link>
          </div>
        }
      />
    </div>
  );
}
