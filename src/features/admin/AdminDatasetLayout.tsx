import { Link, Outlet, useLocation, useParams } from 'react-router-dom';
import { AppErrorBoundary } from '../../components/AppErrorBoundary';
import { PaperCard } from '../../components/PaperCard';
import { roleMeetsMinimum, useAdminContext } from './AdminContext';
import { RequireDatasetRole } from './AdminGuards';
import { ADMIN_CHILD_SECTIONS } from './adminRoutesMeta';

export function AdminDatasetLayout() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { pathname } = useLocation();
  const { getDatasetRole } = useAdminContext();
  const role = getDatasetRole(datasetId);
  const isSupervisor = roleMeetsMinimum(role, 'supervisor');

  const basePath = `/admin/d/${datasetId}`;

  return (
    <RequireDatasetRole min="editor">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-3 print:hidden">
          <div>
            <Link
              to="/admin"
              className="pi-mono inline-flex min-h-[32px] items-center text-[12px] font-bold text-[var(--terracotta-on-navy)] hover:underline"
            >
              ← All Datasets
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="pi-serif text-[26px] leading-tight text-[var(--cream-text)]">
                Dataset: {datasetId}
              </h2>
              {role && (
                <span className="pi-mono rounded-full border border-[var(--paper-edge)]/40 bg-[var(--paper)] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[var(--navy-700)]">
                  Role: {role}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-[230px_1fr] print:block">
          <aside className="print:hidden">
            <PaperCard className="p-3">
              <nav aria-label="Dataset admin sections" className="flex flex-col gap-1">
                <Link
                  to={basePath}
                  className={`inline-flex min-h-[40px] items-center rounded-[9px] px-3 py-1.5 pi-mono text-[13px] no-underline transition-colors ${
                    pathname === basePath
                      ? 'bg-[var(--navy-700)] font-bold text-[var(--paper-soft)]'
                      : 'text-[var(--ink)] hover:bg-[var(--paper-soft)]'
                  }`}
                >
                  Dashboard
                </Link>
                {ADMIN_CHILD_SECTIONS.filter((sec) =>
                  roleMeetsMinimum(role, sec.minRole ?? 'editor'),
                ).map((sec) => {
                  const target = `${basePath}/${sec.slug}`;
                  const active = pathname === target;
                  return (
                    <Link
                      key={sec.slug}
                      to={target}
                      className={`inline-flex min-h-[40px] items-center rounded-[9px] px-3 py-1.5 pi-mono text-[13px] no-underline transition-colors ${
                        active
                          ? 'bg-[var(--navy-700)] font-bold text-[var(--paper-soft)]'
                          : 'text-[var(--ink-muted)] hover:bg-[var(--paper-soft)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {sec.title}
                    </Link>
                  );
                })}
              </nav>

              {!isSupervisor && (
                <div className="mt-3 rounded-[10px] border border-[var(--paper-edge)] bg-[var(--paper-soft)] p-2.5 pi-mono text-[11px] leading-snug text-[var(--ink-muted)]">
                  <strong className="block text-[var(--ink)]">Editor Access</strong>
                  Publish and Members are locked to Supervisors. Your edits save as drafts for
                  Supervisor review.
                </div>
              )}
            </PaperCard>
          </aside>

          <PaperCard className="print:border-none print:bg-white print:p-0 print:shadow-none">
            <AppErrorBoundary variant="route" datasetId={datasetId} resetKey={pathname}>
              <Outlet />
            </AppErrorBoundary>
          </PaperCard>
        </div>
      </div>
    </RequireDatasetRole>
  );
}
