import { Link, Outlet } from 'react-router-dom';
import { APP_NAME, DEFAULT_DATASET_ID } from '../../app/constants';
import { useAdminContext } from './AdminContext';
import { RequireAuth } from './AdminGuards';

export function AdminLayout() {
  const { admin, isPlatformOwner, logout } = useAdminContext();

  return (
    <RequireAuth>
      <div className="flex min-h-screen flex-col bg-surface-muted text-text print:bg-white">
        <header className="border-b border-border bg-surface print:hidden">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex flex-wrap items-center gap-4">
              <Link to="/admin" className="text-lg font-bold text-primary hover:underline">
                {APP_NAME} Admin
              </Link>
              <Link
                to={`/c/${DEFAULT_DATASET_ID}`}
                className="text-sm text-text-muted hover:text-text hover:underline"
              >
                Public Portal
              </Link>
              {isPlatformOwner && (
                <>
                  <Link
                    to="/admin/platform/datasets"
                    className="text-sm font-medium text-text hover:text-primary hover:underline"
                  >
                    Platform Datasets
                  </Link>
                  <Link
                    to="/admin/platform/admins"
                    className="text-sm font-medium text-text hover:text-primary hover:underline"
                  >
                    Platform Admins
                  </Link>
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              <span className="text-sm text-text-muted">
                {admin?.name} ({isPlatformOwner ? 'Platform Owner' : admin?.email})
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                className="min-h-[44px] rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-surface-muted"
              >
                Sign out
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
          <Outlet />
        </main>
      </div>
    </RequireAuth>
  );
}
