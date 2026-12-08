import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../app/auth';
import { ADMIN_CHILD_SECTIONS } from './adminRoutesMeta';

export function AdminDashboardPage() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { user } = useAuth();

  return (
    <section aria-labelledby="admin-dashboard-title" className="space-y-4">
      <h1 id="admin-dashboard-title" className="text-xl font-bold text-text">
        Dashboard — {datasetId}
      </h1>
      <p className="text-sm text-text-muted">
        Signed in as <strong>{user?.name}</strong> (role: <code>{user?.role}</code>). Coming in
        prompt 3.
      </p>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {ADMIN_CHILD_SECTIONS.map((sec) => (
          <Link
            key={sec.slug}
            to={`/admin/d/${datasetId}/${sec.slug}`}
            className="flex min-h-[44px] items-center rounded-md border border-border px-3 py-2 text-sm font-medium text-text hover:border-primary"
          >
            {sec.title}
          </Link>
        ))}
      </div>
    </section>
  );
}
