import { useEffect } from 'react';
import { Link, Outlet, useParams } from 'react-router-dom';
import { APP_NAME, DEFAULT_DATASET_ID } from '../../app/constants';
import { ArtefactDefs } from '../../components/artefacts';
import { ensureLanguageFontsLoaded } from '../../i18n';
import { SUPPORTED_LANGUAGE_CODES } from '../../i18n/languages';
import { useAdminContext } from './AdminContext';
import { RequireAuth } from './AdminGuards';

export function AdminLayout() {
  const { datasetId } = useParams<{ datasetId?: string }>();
  const { admin, isPlatformOwner, logout, ensureAuthListener } = useAdminContext();

  useEffect(() => {
    ensureAuthListener();
  }, [ensureAuthListener]);

  // Ensure all 5 script subsets are available when editors inspect multi-language tabs
  useEffect(() => {
    for (const code of SUPPORTED_LANGUAGE_CODES) {
      ensureLanguageFontsLoaded(code);
    }
  }, []);

  return (
    <RequireAuth>
      <div className="pi-admin-shell flex min-h-screen flex-col print:bg-white">
        <ArtefactDefs />
        <header className="pi-admin-header border-b border-[var(--espresso)]/15 bg-[var(--navy-900)] print:hidden">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex flex-wrap items-center gap-4">
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 text-[20px] font-bold tracking-tight text-[var(--cream-text)] no-underline hover:opacity-90"
              >
                {APP_NAME}
                <span className="rounded-md bg-[var(--terracotta)] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--cream-text)]">
                  Admin
                </span>
              </Link>
              <Link
                to={`/c/${datasetId || DEFAULT_DATASET_ID}`}
                className="inline-flex min-h-[36px] items-center text-[13px] font-medium text-[var(--cream-muted)] hover:text-[var(--cream-text)] hover:underline"
              >
                Public Portal
              </Link>
              {isPlatformOwner && (
                <>
                  <Link
                    to="/admin/platform/datasets"
                    className="pi-mono inline-flex min-h-[36px] items-center text-[13px] font-bold text-[var(--cream-text)] hover:text-[var(--terracotta-on-navy)] hover:underline"
                  >
                    Platform Datasets
                  </Link>
                  <Link
                    to="/admin/platform/admins"
                    className="pi-mono inline-flex min-h-[36px] items-center text-[13px] font-bold text-[var(--cream-text)] hover:text-[var(--terracotta-on-navy)] hover:underline"
                  >
                    Platform Admins
                  </Link>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="pi-mono text-[12px] text-[var(--cream-muted)]">
                {admin?.name} ({isPlatformOwner ? 'Platform Owner' : admin?.email})
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                className="pi-mono min-h-[40px] cursor-pointer rounded-[10px] border border-[var(--paper-edge)]/40 bg-[var(--paper-soft)] px-3.5 py-1.5 text-[12px] font-bold text-[var(--ink)] transition-colors hover:bg-[var(--paper)]"
              >
                Sign out
              </button>
            </div>
          </div>
        </header>

        <main className="pi-admin-root mx-auto w-full max-w-6xl flex-1 px-4 py-6 print:max-w-none print:p-0">
          <Outlet />
        </main>
      </div>
    </RequireAuth>
  );
}
