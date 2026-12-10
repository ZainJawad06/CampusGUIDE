import type { ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { PaperCard } from '../../components/PaperCard';
import { roleMeetsMinimum, useAdminContext } from './AdminContext';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { admin, loading } = useAdminContext();

  if (loading) {
    return (
      <div className="pi-admin-shell flex min-h-screen items-center justify-center p-4">
        <div className="pi-admin-root w-full max-w-md">
          <PaperCard>
            <p role="status" className="pi-mono text-[13px] text-[var(--ink-muted)]">
              Checking admin session...
            </p>
          </PaperCard>
        </div>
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
      <div className="mx-auto max-w-lg">
        <PaperCard as="section" ariaLabelledBy="owner-denied-title">
          <div role="alert" className="space-y-3">
            <h1
              id="owner-denied-title"
              className="pi-serif text-[24px] text-[var(--terracotta-ink)]"
            >
              Access Denied
            </h1>
            <p className="pi-mono text-[13px] text-[var(--ink-muted)]">
              Only the Platform Owner can access platform management pages (signed in as{' '}
              <code>{admin?.email ?? 'anonymous'}</code>).
            </p>
            <div>
              <Link to="/admin" className="pi-btn pi-btn--primary">
                Back to Managed Datasets
              </Link>
            </div>
          </div>
        </PaperCard>
      </div>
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
      <div className="mx-auto max-w-lg">
        <PaperCard as="section" ariaLabelledBy="access-denied-title">
          <div role="alert" className="space-y-3">
            <h1
              id="access-denied-title"
              className="pi-serif text-[24px] text-[var(--terracotta-ink)]"
            >
              Access Denied
            </h1>
            <p className="pi-mono text-[13px] text-[var(--ink-muted)]">
              Your account ({role ?? user?.role ?? 'anonymous'}) does not have <code>{min}</code>{' '}
              permission for dataset <code>{datasetId}</code>.
            </p>
            <div>
              <Link to="/admin" className="pi-btn pi-btn--primary">
                Back to Managed Datasets
              </Link>
            </div>
          </div>
        </PaperCard>
      </div>
    );
  }

  return <>{children}</>;
}
