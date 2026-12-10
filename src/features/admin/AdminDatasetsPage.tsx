import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { canAccessDataset } from '../../app/guards';
import { PaperCard } from '../../components/PaperCard';
import { TicketDivider } from '../../components/TicketDivider';
import {
  createFirestoreAdminService,
  type DatasetSettingRecord,
} from '../../data/firestoreAdminService';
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
      <PaperCard notched>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1
              id="admin-datasets-title"
              className="pi-serif text-[28px] leading-tight text-[var(--ink)]"
            >
              Managed Datasets
            </h1>
            <p className="pi-mono mt-1 text-[12px] text-[var(--ink-muted)]">
              {isPlatformOwner
                ? 'Platform owner view: all datasets across the platform.'
                : `Scoped view for ${admin?.name ?? 'admin'}: datasets assigned to your account.`}
            </p>
          </div>

          {isPlatformOwner && isFirebaseEnabled && (
            <Link to="/admin/platform/datasets" className="pi-btn pi-btn--primary">
              Manage Platform Datasets
            </Link>
          )}
        </div>

        <TicketDivider />

        {error && (
          <div
            role="alert"
            className="mb-3 rounded-[10px] border border-[var(--terracotta)] bg-[var(--paper-soft)] p-3 pi-mono text-[12px] text-[var(--terracotta-ink)]"
          >
            {error}
          </div>
        )}

        {loading ? (
          <p className="pi-mono text-[13px] text-[var(--ink-muted)]">Loading datasets...</p>
        ) : datasets.length === 0 ? (
          <p className="rounded-[10px] border border-[var(--paper-edge)] bg-[var(--paper-soft)] p-4 pi-mono text-[13px] text-[var(--ink-muted)]">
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
                    className="flex min-h-[44px] flex-col rounded-[12px] border border-[var(--paper-edge)] bg-[var(--paper-soft)] p-4 no-underline transition-colors hover:border-[var(--terracotta)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="pi-serif text-[20px] text-[var(--ink)]">
                        {getText(ds.name, 'en')}
                      </span>
                      <div className="flex items-center gap-1.5 pi-mono text-[11px]">
                        {role && (
                          <span className="rounded-full border border-[var(--navy-700)]/30 bg-[var(--paper)] px-2.5 py-0.5 font-bold uppercase text-[var(--navy-700)]">
                            {role}
                          </span>
                        )}
                        {ds.isDemo && (
                          <span className="rounded-full border border-[var(--ochre)] bg-[var(--paper)] px-2 py-0.5 font-bold uppercase text-[var(--ochre-ink)]">
                            demo
                          </span>
                        )}
                        <span className="rounded-full border border-[var(--paper-edge)] bg-[var(--paper)] px-2 py-0.5 font-bold uppercase text-[var(--ink-muted)]">
                          {isArchived ? 'archived' : ds.status}
                        </span>
                      </div>
                    </div>
                    <span className="pi-mono mt-1.5 text-[12px] text-[var(--ink-muted)]">
                      ID: <code>{ds.id}</code> · Languages: {ds.languages.join(', ')}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </PaperCard>
    </section>
  );
}
