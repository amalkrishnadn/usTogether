import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Heart, KeyRound, Loader2, LogOut, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import BrandMark from '../components/BrandMark';
import { useAuth } from '../hooks/useAuth';
import { useWorkspace } from '../context/WorkspaceContext';
import { getErrorMessage } from '../services/AxiosConfig';

export default function WorkspaceSetup() {
  const { user, logout } = useAuth();
  const { createWorkspace, joinWorkspace } = useWorkspace();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialInvite = searchParams.get('invite') || '';

  const [mode, setMode] = useState(initialInvite ? 'join' : 'create');
  const [createForm, setCreateForm] = useState({
    name: '',
    description: '',
    anniversaryDate: '',
  });
  const [inviteCode, setInviteCode] = useState(initialInvite.toUpperCase());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    if (createForm.name.trim().length < 2) {
      setError('Please enter a workspace name (at least 2 characters).');
      return;
    }

    setSubmitting(true);
    try {
      await createWorkspace({
        name: createForm.name.trim(),
        description: createForm.description.trim(),
        anniversaryDate: createForm.anniversaryDate || undefined,
      });
      toast.success('Workspace created! Share the invite code with your partner.');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const msg = getErrorMessage(err, 'Could not create workspace.');
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    setError('');
    if (!inviteCode.trim()) {
      setError('Please enter your partner’s invitation code.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await joinWorkspace(inviteCode.trim().toUpperCase());
      toast.success(res.message || 'Joined workspace!');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const msg = getErrorMessage(err, 'Could not join workspace.');
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <main className="min-h-screen bg-linen px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between">
          <BrandMark />
          <button
            type="button"
            onClick={handleLogout}
            className="btn-ghost text-xs"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>

        <div className="mt-10 card-base p-7 sm:p-10 shadow-card">
          <div className="mb-6">
            <span className="badge-soft bg-blush-light text-ink border border-blush/40">
              <Heart className="h-3.5 w-3.5 text-blush-dark" fill="#D9A8AE" fillOpacity={0.45} />
              Private Two-Person Space
            </span>
            <h1 className="mt-4 font-serif text-3xl text-ink">
              Welcome, {user?.name?.split(' ')[0]}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Create a new shared workspace for the two of you, or enter the
              single-use invitation code your partner shared.
            </p>
          </div>

          {/* Mode selector */}
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-sand bg-linen p-1.5 mb-7">
            <button
              type="button"
              onClick={() => {
                setMode('create');
                setError('');
              }}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition-all ${
                mode === 'create'
                  ? 'bg-surface text-ink shadow-soft'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <Sparkles className="h-4 w-4 text-taupe-dark" />
              Create workspace
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('join');
                setError('');
              }}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition-all ${
                mode === 'join'
                  ? 'bg-surface text-ink shadow-soft'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <KeyRound className="h-4 w-4 text-taupe-dark" />
              Join with code
            </button>
          </div>

          {error && (
            <div className="mb-5 rounded-xl border border-blush/60 bg-blush-light px-4 py-3 text-sm text-ink">
              {error}
            </div>
          )}

          {mode === 'create' ? (
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label
                  htmlFor="workspace-name"
                  className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
                >
                  Workspace name
                </label>
                <input
                  id="workspace-name"
                  type="text"
                  placeholder="e.g. Amal & Maya's Home"
                  value={createForm.name}
                  onChange={(e) =>
                    setCreateForm((p) => ({ ...p, name: e.target.value }))
                  }
                  className="input-field"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="workspace-description"
                  className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
                >
                  Short intention or note (optional)
                </label>
                <textarea
                  id="workspace-description"
                  rows={2}
                  placeholder="Planning our weeks, trips, and goals together."
                  value={createForm.description}
                  onChange={(e) =>
                    setCreateForm((p) => ({ ...p, description: e.target.value }))
                  }
                  className="input-field resize-none"
                />
              </div>

              <div>
                <label
                  htmlFor="anniversary-date"
                  className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
                >
                  Relationship start date (optional)
                </label>
                <input
                  id="anniversary-date"
                  type="date"
                  min="1900-01-01"
                  max={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0,10)}
                  value={createForm.anniversaryDate}
                  onChange={(e) =>
                    setCreateForm((p) => ({
                      ...p,
                      anniversaryDate: e.target.value,
                    }))
                  }
                  className="input-field"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full py-3"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {submitting ? 'Creating workspace...' : 'Create private workspace'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleJoin} className="space-y-4">
              <div>
                <label
                  htmlFor="join-code"
                  className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
                >
                  Single-use invitation code
                </label>
                <input
                  id="join-code"
                  type="text"
                  placeholder="XXXX-XXXX"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  className="input-field font-mono text-center text-lg tracking-[0.2em] uppercase"
                  required
                />
                <p className="mt-2 text-xs text-muted">
                  Invitation codes expire after 24 hours and can only be used
                  once. Maximum two members per workspace.
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full py-3"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {submitting ? 'Joining workspace...' : 'Join workspace'}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
