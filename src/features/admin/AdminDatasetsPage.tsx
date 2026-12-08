import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/auth';
import { canAccessDataset } from '../../app/guards';
import { useDataService } from '../../data/provider';
import { getText } from '../../data/schemas';
import type { DatasetConfig } from '../../data/types';

export function AdminDatasetsPage() {
  const { user } = useAuth();
  const dataService = useDataService();
  const [datasets, setDatasets] = useState<DatasetConfig[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    dataService
      .listDatasets()
      .then((list) => {
        if (active) {
          setDatasets(list);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dataService]);

  const visibleDatasets = datasets.filter((ds) => canAccessDataset(user, ds.id));

  return (
    <section aria-labelledby="admin-datasets-title" className="space-y-4">
      <div>
        <h1 id="admin-datasets-title" className="text-2xl font-bold text-text">
          Managed Datasets
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          {user?.role === 'owner'
            ? 'Platform owner view: all available datasets.'
            : 'Scoped view: datasets assigned to your account.'}
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-text-muted">Loading datasets...</p>
      ) : visibleDatasets.length === 0 ? (
        <p className="rounded-lg border border-border bg-surface p-4 text-sm text-text-muted">
          No datasets assigned to your account.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {visibleDatasets.map((ds) => (
            <li key={ds.id}>
              <Link
                to={`/admin/d/${ds.id}`}
                className="flex min-h-[44px] flex-col rounded-lg border border-border bg-surface p-4 hover:border-primary"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-semibold text-text">
                    {getText(ds.name, 'en')}
                  </span>
                  <span className="rounded bg-surface-muted px-2 py-0.5 text-xs font-medium text-text-muted">
                    {ds.status}
                  </span>
                </div>
                <span className="mt-1 text-xs text-text-muted">ID: {ds.id}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
