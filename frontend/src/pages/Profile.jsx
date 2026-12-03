import { useEffect, useState } from 'react';
import { KeyRound, Loader2, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import Avatar from '../components/Avatar';
import { useAuth } from '../hooks/useAuth';
import { useWorkspace } from '../context/WorkspaceContext';
import { AuthAPI } from '../services/AuthAPI';
import { getErrorMessage } from '../services/AxiosConfig';

export default function Profile() {
  const { user, updateUser } = useAuth();
  const { refreshWorkspace } = useWorkspace();

  const [profileForm, setProfileForm] = useState({
    name: '',
    bio: '',
    avatar: '',
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name || '',
        bio: user.bio || '',
        avatar: user.avatar || '',
      });
    }
  }, [user]);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (profileForm.name.trim().length < 2) {
      toast.error('Name must be at least 2 characters.');
      return;
    }

    setSavingProfile(true);
    try {
      const data = await AuthAPI.updateProfile({
        name: profileForm.name.trim(),
        bio: profileForm.bio.trim(),
        avatar: profileForm.avatar.trim(),
      });
      updateUser(data.user);
      await refreshWorkspace();
      toast.success('Profile updated');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update profile'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword.length < 6) {
      toast.error('New password must be at least 6 characters.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      await AuthAPI.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      toast.success('Password updated');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update password'));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <section className="card-base p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-sand">
          <Avatar
            name={profileForm.name || user?.name}
            src={profileForm.avatar}
            size="xl"
          />
          <div>
            <h2 className="font-serif text-2xl text-ink">{user?.name}</h2>
            <p className="text-sm text-muted">{user?.email}</p>
          </div>
        </div>

        <form onSubmit={handleProfileSubmit} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-name"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Full name
              </label>
              <input
                id="profile-name"
                type="text"
                value={profileForm.name}
                onChange={(e) =>
                  setProfileForm((p) => ({ ...p, name: e.target.value }))
                }
                className="input-field"
                required
              />
            </div>

            <div>
              <label
                htmlFor="profile-avatar"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Avatar image URL (optional)
              </label>
              <input
                id="profile-avatar"
                type="url"
                placeholder="https://..."
                value={profileForm.avatar}
                onChange={(e) =>
                  setProfileForm((p) => ({ ...p, avatar: e.target.value }))
                }
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="profile-bio"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
            >
              Short bio
            </label>
            <textarea
              id="profile-bio"
              rows={2}
              maxLength={200}
              placeholder="A short note about you..."
              value={profileForm.bio}
              onChange={(e) =>
                setProfileForm((p) => ({ ...p, bio: e.target.value }))
              }
              className="input-field resize-none"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingProfile}
              className="btn-primary"
            >
              {savingProfile ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {savingProfile ? 'Saving...' : 'Save profile'}
            </button>
          </div>
        </form>
      </section>

      {/* Password */}
      <section className="card-base p-6 sm:p-8">
        <div className="mb-5 flex items-center gap-2.5">
          <KeyRound className="h-4 w-4 text-taupe-dark" />
          <h3 className="font-serif text-xl text-ink">Security & Password</h3>
        </div>

        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="current-password"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
            >
              Current password
            </label>
            <input
              id="current-password"
              type="password"
              value={passwordForm.currentPassword}
              onChange={(e) =>
                setPasswordForm((p) => ({
                  ...p,
                  currentPassword: e.target.value,
                }))
              }
              className="input-field"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="new-password"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
              >
                New password
              </label>
              <input
                id="new-password"
                type="password"
                value={passwordForm.newPassword}
                onChange={(e) =>
                  setPasswordForm((p) => ({
                    ...p,
                    newPassword: e.target.value,
                  }))
                }
                className="input-field"
                required
              />
            </div>
            <div>
              <label
                htmlFor="confirm-new-password"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Confirm new password
              </label>
              <input
                id="confirm-new-password"
                type="password"
                value={passwordForm.confirmPassword}
                onChange={(e) =>
                  setPasswordForm((p) => ({
                    ...p,
                    confirmPassword: e.target.value,
                  }))
                }
                className="input-field"
                required
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingPassword}
              className="btn-secondary"
            >
              {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
              {savingPassword ? 'Updating...' : 'Update password'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
