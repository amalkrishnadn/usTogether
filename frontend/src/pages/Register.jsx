import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import AuthLayout from '../layouts/AuthLayout';
import { useAuth } from '../hooks/useAuth';
import { WorkspaceAPI } from '../services/WorkspaceAPI';
import { getErrorMessage } from '../services/AxiosConfig';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const inviteParam = searchParams.get('invite') || '';

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    inviteCode: inviteParam.toUpperCase(),
  });
  const [hasInvite, setHasInvite] = useState(Boolean(inviteParam));
  const [inviteInfo, setInviteInfo] = useState(null);
  const [inviteError, setInviteError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const code = form.inviteCode.trim().toUpperCase();
    if (!hasInvite || code.length < 6) {
      setInviteInfo(null);
      setInviteError('');
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await WorkspaceAPI.verifyInvite(code);
        if (!cancelled) {
          setInviteInfo(res);
          setInviteError('');
        }
      } catch (err) {
        if (!cancelled) {
          setInviteInfo(null);
          setInviteError(getErrorMessage(err, 'Invalid invitation code.'));
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [form.inviteCode, hasInvite]);

  const handleChange = (e) => {
    setError('');
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === 'inviteCode' ? value.toUpperCase() : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.name.trim().length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      };
      if (hasInvite && form.inviteCode.trim()) {
        payload.inviteCode = form.inviteCode.trim();
      }

      const data = await register(payload);
      toast.success(
        data.workspace
          ? `Welcome! Joined "${data.workspace.name}".`
          : 'Account created. Set up your workspace next.'
      );
      navigate(data.workspace ? '/dashboard' : '/workspace-setup', {
        replace: true,
      });
    } catch (err) {
      const msg = getErrorMessage(err, 'Could not create account.');
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start a private space together, or join your partner with an invite code."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <div className="rounded-xl border border-blush/60 bg-blush-light px-4 py-3 text-sm text-ink">
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="name"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
          >
            Your name
          </label>
          <input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            placeholder="e.g. Amal"
            value={form.name}
            onChange={handleChange}
            className="input-field"
            required
          />
        </div>

        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
          >
            Email address
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={handleChange}
            className="input-field"
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Min. 6 chars"
                value={form.password}
                onChange={handleChange}
                className="input-field pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1 top-1/2 -translate-y-1/2 grid h-10 w-10 place-items-center rounded-lg text-muted hover:text-ink"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="confirmPassword"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
            >
              Confirm password
            </label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Repeat password"
              value={form.confirmPassword}
              onChange={handleChange}
              className="input-field"
              required
            />
          </div>
        </div>

        {/* Optional invitation code toggle */}
        <div className="rounded-xl border border-sand bg-linen/70 p-3.5">
          <button
            type="button"
            onClick={() => setHasInvite((prev) => !prev)}
            className="flex w-full items-center justify-between text-left text-xs font-medium text-ink"
          >
            <span className="inline-flex items-center gap-2">
              <KeyRound className="h-3.5 w-3.5 text-taupe-dark" />
              I have an invitation code from my partner
            </span>
            <span className="text-taupe-dark">
              {hasInvite ? 'Hide' : 'Add code'}
            </span>
          </button>

          {hasInvite && (
            <div className="mt-3 space-y-2">
              <input
                id="inviteCode"
                name="inviteCode"
                type="text"
                placeholder="XXXX-XXXX"
                value={form.inviteCode}
                onChange={handleChange}
                className="input-field font-mono tracking-widest uppercase"
              />
              {inviteInfo?.valid && (
                <p className="flex items-center gap-1.5 text-xs text-ink">
                  <CheckCircle2 className="h-3.5 w-3.5 text-taupe-dark shrink-0" />
                  Joining workspace: <strong>{inviteInfo.workspaceName}</strong>
                </p>
              )}
              {inviteError && (
                <p className="text-xs text-blush-dark">{inviteError}</p>
              )}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="btn-primary w-full py-3"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? 'Creating account...' : 'Create account'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-medium text-ink underline decoration-taupe underline-offset-4 hover:text-taupe-dark"
        >
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
