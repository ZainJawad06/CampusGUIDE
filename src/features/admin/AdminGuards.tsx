import type { ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { roleMeetsMinimum, useAdminContext } from './AdminContext';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { admin, loading } = useAdminContext();

  if (loading) {
    return (
      <div className="mx-auto my-12 max-w-md rounded-lg border border-border bg-surface p-6 text-sm text-text-muted">
        Checking admin session...
      </div>
    );
  }

  if (!admin || !admin.active) {
    return <Navigate to="/admin/login" replace />;
  }

  return <>{children}</>;
}

export function RequirePlatformOwner({ children }: { children: ReactNode }) {
  const { isPlatformOwner, admin } = useAdminContext();

  if (!isPlatformOwner) {
    return (
      <section
        role="alert"
        aria-labelledby="owner-denied-title"
        className="mx-auto max-w-lg rounded-lg border border-danger/40 bg-surface p-6"
      >
        <h1 id="owner-denied-title" className="text-xl font-bold text-danger">
          Access Denied
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          Only the Platform Owner can access platform management pages (signed in as{' '}
          <code>{admin?.email ?? 'anonymous'}</code>).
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

  return <>{children}</>;
}

export function RequireDatasetRole({
  min,
  children,
}: {
  min: 'editor' | 'supervisor';
  children: ReactNode;
}) {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { getDatasetRole, user } = useAdminContext();
  const role = getDatasetRole(datasetId);

  if (!roleMeetsMinimum(role, min)) {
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
          Your account ({role ?? user?.role ?? 'anonymous'}) does not have{' '}
          <code>{min}</code> permission for dataset <code>{datasetId}</code>.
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

  return <>{children}</>;
}
