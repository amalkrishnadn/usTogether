import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Heart,
  Link2,
  Loader2,
  Lock,
  RefreshCw,
  Save,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Avatar from '../components/Avatar';
import InstallAppCard from '../components/InstallAppCard';
import PushSettings from '../components/PushSettings';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatShortDate } from '../utils/dateUtils';
import { dateKeyInZone } from '../utils/relationshipCalendar';
import { getErrorMessage } from '../services/AxiosConfig';

export default function Settings() {
  const { workspace, updateWorkspace, generateInvite } = useWorkspace();

  const [form, setForm] = useState({
    name: '',
    description: '',
    anniversaryDate: '',
  });
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    if (workspace) {
      setForm({
        name: workspace.name || '',
        description: workspace.description || '',
        anniversaryDate: workspace.anniversaryDate
          ? new Date(workspace.anniversaryDate).toISOString().split('T')[0]
          : '',
      });
    }
  // A socket refresh may replace the workspace object with identical data.
  // Do not overwrite an in-progress date edit on those harmless refreshes.
  }, [workspace?._id, workspace?.name, workspace?.description, workspace?.anniversaryDate]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (form.name.trim().length < 2) {
      toast.error('Workspace name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      const payload = {};
      if (form.name.trim() !== (workspace?.name || '')) payload.name = form.name.trim();
      if (form.description.trim() !== (workspace?.description || '')) payload.description = form.description.trim();
      if ((form.anniversaryDate || null) !== dateKeyInZone(workspace?.anniversaryDate)) payload.anniversaryDate = form.anniversaryDate || null;
      if (Object.keys(payload).length) await updateWorkspace(payload);
      toast.success('Workspace settings saved');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update workspace'));
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateInvite = async () => {
    setRegenerating(true);
    try {
      await generateInvite();
      toast.success('New single-use invitation code generated');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not generate invite code'));
    } finally {
      setRegenerating(false);
    }
  };

  const copyToClipboard = async (value, type) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(type);
      toast.success(type === 'code' ? 'Code copied' : 'Invite link copied');
      setTimeout(() => setCopied(''), 2000);
    } catch {
      toast.error('Copy failed');
    }
  };

  const inviteLink = workspace?.inviteCode
    ? `${window.location.origin}/register?invite=${workspace.inviteCode}`
    : '';

  return (
    <div className="space-y-6 max-w-4xl">
      <InstallAppCard />
      <PushSettings />
      {/* Workspace Details */}
      <section className="card-base p-6 sm:p-8">
        <div className="mb-6">
          <h2 className="font-serif text-2xl text-ink">Workspace Details</h2>
          <p className="mt-1 text-sm text-muted">
            Both members have equal permissions to update shared workspace
            settings.
          </p>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ws-name"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Workspace name
              </label>
              <input
                id="ws-name"
                type="text"
                value={form.name}
                onChange={(e) =>
                  setForm((p) => ({ ...p, name: e.target.value }))
                }
                className="input-field"
                required
              />
            </div>

            <div>
              <label
                htmlFor="ws-anniversary"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Relationship start date / anniversary
              </label>
              <input
                id="ws-anniversary"
                type="date"
                min="1900-01-01"
                max={dateKeyInZone(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone)}
                value={form.anniversaryDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, anniversaryDate: e.target.value }))
                }
                className="input-field"
              />
              <p className="mt-1.5 text-xs text-muted">Both partners share this date. It updates the Our Story counter and anniversary reminders.</p>
            </div>
          </div>

          <div>
            <label
              htmlFor="ws-description"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
            >
              Description
            </label>
            <textarea
              id="ws-description"
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
              placeholder="A brief note about what this space is for..."
              className="input-field resize-none"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {saving ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </form>
      </section>

      {/* Members */}
      <section className="card-base p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h2 className="font-serif text-2xl text-ink">Members</h2>
            <p className="mt-1 text-sm text-muted">
              Private workspace strictly limited to two active members.
            </p>
          </div>
          <span className="badge-soft bg-taupe-light text-ink border border-sand">
            <Heart
              className="h-3.5 w-3.5 text-blush-dark"
              fill="#D9A8AE"
              fillOpacity={0.45}
            />
            {workspace?.members?.length || 0} of 2 active
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {workspace?.members?.map((member, index) => (
            <div
              key={member._id}
              className="flex items-center gap-4 rounded-2xl border border-sand bg-linen/60 p-4"
            >
              <Avatar
                name={member.name}
                src={member.avatar}
                size="lg"
                tone={index === 1 ? 'blush' : 'taupe'}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-ink">{member.name}</p>
                <p className="truncate text-xs text-muted">{member.email}</p>
                {member.bio && (
                  <p className="mt-1 line-clamp-2 text-xs text-muted">
                    {member.bio}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Invite management */}
        <div className="mt-6 border-t border-sand pt-6">
          {workspace?.isFull ? (
            <div className="flex items-center gap-3 rounded-2xl border border-sand bg-linen/60 px-4 py-3.5 text-sm text-muted">
              <Lock className="h-4 w-4 text-taupe-dark shrink-0" />
              Both member slots are filled. This workspace is private and locked
              to you and your partner.
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="font-serif text-lg text-ink">
                  Partner Invitation
                </h3>
                <p className="mt-1 text-sm text-muted">
                  Single-use invitation code. Automatically invalidated once your
                  partner joins or after 24 hours.
                </p>
              </div>

              {workspace?.inviteCode ? (
                <div className="flex flex-col gap-3 rounded-2xl border border-sand bg-linen/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-mono text-lg font-semibold tracking-[0.18em] text-ink">
                      {workspace.inviteCode}
                    </p>
                    {workspace.inviteCodeExpiresAt && (
                      <p className="mt-0.5 text-xs text-muted">
                        Expires {formatShortDate(workspace.inviteCodeExpiresAt)}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        copyToClipboard(workspace.inviteCode, 'code')
                      }
                      className="btn-secondary px-3.5 py-2 text-xs"
                    >
                      {copied === 'code' ? (
                        <Check className="h-3.5 w-3.5 text-taupe-dark" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      Copy code
                    </button>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(inviteLink, 'link')}
                      className="btn-secondary px-3.5 py-2 text-xs"
                    >
                      {copied === 'link' ? (
                        <Check className="h-3.5 w-3.5 text-taupe-dark" />
                      ) : (
                        <Link2 className="h-3.5 w-3.5" />
                      )}
                      Copy link
                    </button>
                    <button
                      type="button"
                      onClick={handleGenerateInvite}
                      disabled={regenerating}
                      className="btn-ghost px-3 py-2 text-xs"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${
                          regenerating ? 'animate-spin' : ''
                        }`}
                      />
                      Regenerate
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleGenerateInvite}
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
          )}
        </div>
      </section>
    </div>
  );
}
