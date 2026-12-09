import { Link, Outlet, useParams } from 'react-router-dom';
import { roleMeetsMinimum, useAdminContext } from './AdminContext';
import { RequireDatasetRole } from './AdminGuards';
import { ADMIN_CHILD_SECTIONS } from './adminRoutesMeta';

export function AdminDatasetLayout() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { getDatasetRole } = useAdminContext();
  const role = getDatasetRole(datasetId);

  return (
    <RequireDatasetRole min="editor">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 print:hidden">
          <div>
            <Link to="/admin" className="text-xs font-medium text-primary hover:underline">
              ← All Datasets
            </Link>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-text">Dataset: {datasetId}</h2>
              {role && (
                <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-semibold text-primary">
                  Role: {role}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-[220px_1fr] print:block">
          <nav aria-label="Dataset admin sections" className="flex flex-col gap-1 print:hidden">
            <Link
              to={`/admin/d/${datasetId}`}
              className="inline-flex min-h-[44px] items-center rounded-md px-3 py-2 text-sm font-medium hover:bg-surface"
            >
              Dashboard
            </Link>
            {ADMIN_CHILD_SECTIONS.filter((sec) =>
              roleMeetsMinimum(role, sec.minRole ?? 'editor'),
            ).map((sec) => (
              <Link
                key={sec.slug}
                to={`/admin/d/${datasetId}/${sec.slug}`}
                className="inline-flex min-h-[44px] items-center rounded-md px-3 py-2 text-sm text-text-muted hover:bg-surface hover:text-text"
              >
                {sec.title}
              </Link>
            ))}
          </nav>

          <div className="rounded-lg border border-border bg-surface p-6 print:border-none print:p-0">
            <Outlet />
          </div>
        </div>
      </div>
    </RequireDatasetRole>
  );
}
