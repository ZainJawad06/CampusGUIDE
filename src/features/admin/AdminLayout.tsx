import { Link, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../app/auth';
import { APP_NAME, DEFAULT_DATASET_ID } from '../../app/constants';
import { canAccessAdmin } from '../../app/guards';

export function AdminLayout() {
  const { user, logout } = useAuth();

  if (!canAccessAdmin(user) || !user) {
    return <Navigate to="/admin/login" replace />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface-muted text-text">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-4">
            <Link to="/admin" className="text-lg font-bold text-primary hover:underline">
              {APP_NAME} Admin
            </Link>
            <Link
              to={`/c/${DEFAULT_DATASET_ID}`}
              className="text-sm text-text-muted hover:text-text hover:underline"
            >
              Public Portal
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-sm text-text-muted">
              {user.name} ({user.role})
            </span>
            <button
              type="button"
              onClick={logout}
              className="min-h-[44px] rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-surface-muted"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
