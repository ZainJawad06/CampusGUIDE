import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { DEV_PRESET_USERS, useAuth } from '../../app/auth';
import { APP_NAME, DEFAULT_DATASET_ID } from '../../app/constants';

export function AdminLoginPage() {
  const {
    admin,
    loading,
    authError,
    isFirebaseEnabled,
    devFakeAuthAvailable,
    loginAsDevUser,
    loginWithEmail,
    sendPasswordReset,
    clearAuthError,
  } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  if (admin && admin.active) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setResetNotice(null);
    clearAuthError();

    if (!email.trim() || !password) {
      setLocalError('Please enter both email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await loginWithEmail(email, password);
      navigate('/admin');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    setLocalError(null);
    setResetNotice(null);
    clearAuthError();

    if (!email.trim()) {
      setLocalError('Enter your email address above first, then click Forgot password.');
      return;
    }
    try {
      await sendPasswordReset(email);
      setResetNotice(`Password reset email sent to ${email.trim()} (if the account exists).`);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not send reset email.');
    }
  };

  const displayedError = localError ?? authError;

  return (
    <div className="mx-auto my-12 max-w-md rounded-lg border border-border bg-surface p-6 shadow-xs">
      <h1 className="text-xl font-bold text-text">{APP_NAME} Admin Login</h1>

      {displayedError && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-danger/40 bg-red-50 p-3 text-sm text-danger"
        >
          {displayedError}
        </div>
      )}

      {resetNotice && (
        <div
          role="status"
          className="mt-4 rounded-md border border-success/40 bg-green-50 p-3 text-sm text-success"
        >
          {resetNotice}
        </div>
      )}

      {isFirebaseEnabled ? (
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="admin-email" className="block text-sm font-medium text-text">
              Email address
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text"
              placeholder="supervisor@college.edu"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-sm font-medium text-text">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || loading}
            className="min-h-[44px] w-full rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
          >
            {submitting || loading ? 'Signing in...' : 'Sign in'}
          </button>

          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={handleForgotPassword}
              className="font-medium text-primary hover:underline"
            >
              Forgot password?
            </button>
            <span className="text-text-muted">Accounts are provisioned by an admin.</span>
          </div>
        </form>
      ) : !devFakeAuthAvailable ? (
        <div className="mt-4 space-y-3">
          <p className="rounded-md border border-warning/40 bg-amber-50 p-3 text-sm text-warning">
            Firebase Authentication is not configured in this environment. Copy{' '}
            <code>.env.example</code> to <code>.env.local</code> or run{' '}
            <code>npm run dev:emu</code>.
          </p>
        </div>
      ) : null}

      {devFakeAuthAvailable && (
        <div className="mt-6 space-y-3 border-t border-border pt-4">
          <p className="rounded-md border border-border bg-surface-muted p-3 text-xs text-text-muted">
            DEV ONLY (VITE_DEV_FAKE_AUTH=true): Select a simulated admin account to test role and
            dataset route guards.
          </p>

          <ul className="space-y-2">
            {DEV_PRESET_USERS.map((preset) => (
              <li key={preset.uid}>
                <button
                  type="button"
                  onClick={() => {
                    loginAsDevUser(preset);
                    navigate('/admin');
                  }}
                  className="flex min-h-[44px] w-full flex-col items-start rounded-md border border-border bg-surface px-4 py-2 text-left hover:border-primary hover:bg-surface-muted"
                >
                  <span className="text-sm font-semibold text-text">{preset.name}</span>
                  <span className="text-xs text-text-muted">
                    Role: {preset.role}
                    {preset.datasetIds.length > 0
                      ? ` · Datasets: ${preset.datasetIds.join(', ')}`
                      : ' · All datasets'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6 border-t border-border pt-4">
        <Link
          to={`/c/${DEFAULT_DATASET_ID}`}
          className="text-sm font-medium text-primary hover:underline"
        >
          ← Back to public portal
        </Link>
      </div>
    </div>
  );
}
