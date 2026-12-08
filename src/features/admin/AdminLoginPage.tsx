import { Link, useNavigate } from 'react-router-dom';
import { DEV_PRESET_USERS, useAuth } from '../../app/auth';
import { APP_NAME, DEFAULT_DATASET_ID } from '../../app/constants';

export function AdminLoginPage() {
  const { devFakeAuthAvailable, loginAsDevUser } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="mx-auto my-12 max-w-md rounded-lg border border-border bg-surface p-6 shadow-xs">
      <h1 className="text-xl font-bold text-text">{APP_NAME} Admin Login</h1>

      {!devFakeAuthAvailable ? (
        <div className="mt-4 space-y-3">
          <p className="rounded-md border border-warning/40 bg-amber-50 p-3 text-sm text-warning">
            Real authentication is not configured yet (coming in prompt 3). Development fake login
            is disabled.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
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
