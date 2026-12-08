import { Link, Outlet, useParams } from 'react-router-dom';
import { useAuth } from '../../app/auth';
import { canAccessDataset } from '../../app/guards';
import { ADMIN_CHILD_SECTIONS } from './adminRoutesMeta';

export function AdminDatasetLayout() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { user } = useAuth();

  if (!canAccessDataset(user, datasetId)) {
    return (
      <section
        role="alert"
        aria-labelledby="access-denied-title"
        className="mx-auto max-w-lg rounded-lg border border-danger/40 bg-surface p-6"
      >
        <h1 id="access-denied-title" className="text-xl font-bold text-danger">
          Access Denied
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          Your account ({user?.role ?? 'anonymous'}) does not have permission to manage dataset{' '}
          <code>{datasetId}</code>.
        </p>
        <div className="mt-4">
          <Link
            to="/admin"
            className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Back to Managed Datasets
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <Link to="/admin" className="text-xs font-medium text-primary hover:underline">
            ← All Datasets
          </Link>
          <h2 className="text-lg font-bold text-text">Dataset: {datasetId}</h2>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-[220px_1fr]">
        <nav aria-label="Dataset admin sections" className="flex flex-col gap-1">
          <Link
            to={`/admin/d/${datasetId}`}
            className="inline-flex min-h-[44px] items-center rounded-md px-3 py-2 text-sm font-medium hover:bg-surface"
          >
            Dashboard
          </Link>
          {ADMIN_CHILD_SECTIONS.map((sec) => (
            <Link
              key={sec.slug}
              to={`/admin/d/${datasetId}/${sec.slug}`}
              className="inline-flex min-h-[44px] items-center rounded-md px-3 py-2 text-sm text-text-muted hover:bg-surface hover:text-text"
            >
              {sec.title}
            </Link>
          ))}
        </nav>

        <div className="rounded-lg border border-border bg-surface p-6">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
