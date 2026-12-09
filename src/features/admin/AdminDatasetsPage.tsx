import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { canAccessDataset } from '../../app/guards';
import { createFirestoreAdminService, type DatasetSettingRecord } from '../../data/firestoreAdminService';
import { useDataService } from '../../data/provider';
import { getText } from '../../data/schemas';
import type { DatasetConfig } from '../../data/types';
import { useAdminContext } from './AdminContext';

export function AdminDatasetsPage() {
  const { user, admin, memberships, isFirebaseEnabled, isPlatformOwner, getDatasetRole } =
    useAdminContext();
  const dataService = useDataService();
  const [datasets, setDatasets] = useState<Array<DatasetConfig | DatasetSettingRecord>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      if (isFirebaseEnabled) {
        const adminService = createFirestoreAdminService();
        if (isPlatformOwner) {
          return adminService.listAllDatasets();
        }
        const ids = memberships.filter((m) => m.active).map((m) => m.datasetId);
        return adminService.listDatasetsByIds(ids);
      }

      const list = await dataService.listDatasets();
      return list.filter((ds) => canAccessDataset(user, ds.id));
    };

    load()
      .then((list) => {
        if (active) {
          setDatasets(list);
          setError(null);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load datasets.');
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [dataService, isFirebaseEnabled, isPlatformOwner, memberships, user]);

  return (
    <section aria-labelledby="admin-datasets-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 id="admin-datasets-title" className="text-2xl font-bold text-text">
            Managed Datasets
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            {isPlatformOwner
              ? 'Platform owner view: all datasets across the platform.'
              : `Scoped view for ${admin?.name ?? 'admin'}: datasets assigned to your account.`}
          </p>
        </div>

        {isPlatformOwner && isFirebaseEnabled && (
          <Link
            to="/admin/platform/datasets"
            className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Manage Platform Datasets
          </Link>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-danger/40 bg-red-50 p-3 text-sm text-danger">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-text-muted">Loading datasets...</p>
      ) : datasets.length === 0 ? (
        <p className="rounded-lg border border-border bg-surface p-4 text-sm text-text-muted">
          No datasets assigned to your account.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {datasets.map((ds) => {
            const role = getDatasetRole(ds.id);
            const isArchived = 'archived' in ds && ds.archived === true;
            return (
              <li key={ds.id}>
                <Link
                  to={`/admin/d/${ds.id}`}
                  className="flex min-h-[44px] flex-col rounded-lg border border-border bg-surface p-4 hover:border-primary"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-base font-semibold text-text">
                      {getText(ds.name, 'en')}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {role && (
                        <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-semibold text-primary">
                          {role}
                        </span>
                      )}
                      {ds.isDemo && (
                        <span className="rounded bg-amber-50 px-2 py-0.5 text-xs font-medium text-warning">
                          demo
                        </span>
                      )}
                      <span className="rounded bg-surface-muted px-2 py-0.5 text-xs font-medium text-text-muted">
                        {isArchived ? 'archived' : ds.status}
                      </span>
                    </div>
                  </div>
                  <span className="mt-1 text-xs text-text-muted">
                    ID: <code>{ds.id}</code> · Languages: {ds.languages.join(', ')}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
