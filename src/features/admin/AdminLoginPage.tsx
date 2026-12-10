import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/auth';
import { APP_NAME, DEFAULT_DATASET_ID } from '../../app/constants';
import { ArtefactDefs, BrassBook } from '../../components/artefacts';
import { Button } from '../../components/Button';
import { PaperCard } from '../../components/PaperCard';
import { TicketDivider } from '../../components/TicketDivider';
import type { AdminUser } from '../../data/types';

const DEV_PRESET_USERS: readonly AdminUser[] = import.meta.env.DEV
  ? [
      {
        uid: 'dev-owner',
        name: 'Platform Owner (Dev)',
        email: 'owner@campusguide.local',
        role: 'owner',
        datasetIds: [],
        active: true,
      },
      {
        uid: 'dev-supervisor-demo',
        name: 'Demo Supervisor (Dev)',
        email: 'supervisor-demo@campusguide.local',
        role: 'supervisor',
        datasetIds: ['demo'],
        active: true,
      },
      {
        uid: 'dev-editor-demo',
        name: 'Demo Editor (Dev)',
        email: 'editor-demo@campusguide.local',
        role: 'editor',
        datasetIds: ['demo'],
        active: true,
      },
      {
        uid: 'dev-editor-sample',
        name: 'Sample College Editor (Dev)',
        email: 'editor-sample@campusguide.local',
        role: 'editor',
        datasetIds: ['sample-college'],
        active: true,
      },
    ]
  : [];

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
    ensureAuthListener,
  } = useAuth();

  useEffect(() => {
    ensureAuthListener();
  }, [ensureAuthListener]);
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
    <div className="pi-admin-shell flex min-h-screen items-center justify-center px-4 py-10">
      <ArtefactDefs />
      <div className="pi-admin-root w-full max-w-md space-y-4">
        <div className="text-center space-y-1">
          <p className="pi-wordmark">{APP_NAME}</p>
          <p className="pi-date-line pi-en-upper-date">Staff &amp; Supervisor Portal</p>
        </div>

        <PaperCard notched as="section" ariaLabel={`${APP_NAME} Admin Login`}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="pi-serif text-[26px] leading-tight text-[var(--ink)]">
                {APP_NAME} Admin Login
              </h1>
              <p className="pi-mono mt-0.5 text-[12px] text-[var(--ink-muted)]">
                Curate, verify, and publish campus data
              </p>
            </div>
            <BrassBook size={44} />
          </div>

          <TicketDivider />

          {displayedError && (
            <div
              role="alert"
              className="mb-3 rounded-[10px] border border-[var(--terracotta)] bg-[var(--paper-soft)] p-3 pi-mono text-[12px] text-[var(--terracotta-ink)]"
            >
              {displayedError}
            </div>
          )}

          {resetNotice && (
            <div
              role="status"
              className="mb-3 rounded-[10px] border border-[var(--olive)] bg-[var(--paper-soft)] p-3 pi-mono text-[12px] text-[var(--olive-ink)]"
            >
              {resetNotice}
            </div>
          )}

          {isFirebaseEnabled ? (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-email"
                  className="pi-mono block text-[12px] font-bold text-[var(--ink)]"
                >
                  Email address
                </label>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--paper-edge)] bg-[var(--paper-soft)] px-3 py-2 pi-mono text-[13px] text-[var(--ink)]"
                  placeholder="supervisor@college.edu"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="pi-mono block text-[12px] font-bold text-[var(--ink)]"
                >
                  Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--paper-edge)] bg-[var(--paper-soft)] px-3 py-2 pi-mono text-[13px] text-[var(--ink)]"
                />
              </div>

              <Button type="submit" variant="primary" fullWidth disabled={submitting || loading}>
                {submitting || loading ? 'Signing in...' : 'Sign in'}
              </Button>

              <div className="flex flex-wrap items-center justify-between gap-2 pi-mono text-[12px]">
                <button
                  type="button"
                  onClick={() => void handleForgotPassword()}
                  className="min-h-[36px] cursor-pointer border-none bg-transparent p-0 font-bold text-[var(--navy-700)] underline underline-offset-2"
                >
                  Forgot password?
                </button>
                <span className="text-[var(--ink-muted)]">Accounts provisioned by admin.</span>
              </div>
            </form>
          ) : !devFakeAuthAvailable ? (
            <div className="space-y-3">
              <p className="rounded-[10px] border border-[var(--ochre)] bg-[var(--paper-soft)] p-3 pi-mono text-[12px] text-[var(--ochre-ink)]">
                Firebase Authentication is not configured in this environment. Copy{' '}
                <code>.env.example</code> to <code>.env.local</code> or run{' '}
                <code>npm run dev:emu</code>.
              </p>
            </div>
          ) : null}

          {devFakeAuthAvailable && (
            <div className="mt-5 space-y-3 border-t border-[var(--paper-edge)] pt-4">
              <p className="rounded-[10px] border border-[var(--paper-edge)] bg-[var(--paper-soft)] p-3 pi-mono text-[11px] text-[var(--ink-muted)]">
                DEV ONLY (VITE_DEV_FAKE_AUTH=true): Select a simulated admin account to test role
                and dataset route guards.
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
                      className="flex min-h-[44px] w-full cursor-pointer flex-col items-start rounded-[10px] border border-[var(--paper-edge)] bg-[var(--paper-soft)] px-4 py-2 text-left transition-colors hover:border-[var(--terracotta)]"
                    >
                      <span className="pi-serif text-[17px] text-[var(--ink)]">{preset.name}</span>
                      <span className="pi-mono text-[11px] text-[var(--ink-muted)]">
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

          <div className="mt-5 border-t border-[var(--paper-edge)] pt-3">
            <Link
              to={`/c/${DEFAULT_DATASET_ID}`}
              className="pi-mono inline-flex min-h-[36px] items-center text-[13px] font-bold text-[var(--navy-700)] underline underline-offset-2"
            >
              ← Back to public portal
            </Link>
          </div>
        </PaperCard>
      </div>
    </div>
  );
}
