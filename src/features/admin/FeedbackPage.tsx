import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { createFirestoreAdminService, type StoredFeedback } from '../../data/firestoreAdminService';
import { FeedbackStatusSchema, FeedbackTypeSchema } from '../../data/schemas';
import type { FeedbackStatus } from '../../data/types';
import { roleMeetsMinimum, useAdminContext } from './AdminContext';

const PAGE_SIZE = 15;

export function FeedbackPage() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { admin, getDatasetRole } = useAdminContext();
  const isSupervisor = roleMeetsMinimum(getDatasetRole(datasetId), 'supervisor');

  const [entries, setEntries] = useState<StoredFeedback[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [locationFilter, setLocationFilter] = useState('');
  const [page, setPage] = useState(0);

  const reload = useCallback(async () => {
    const list = await createFirestoreAdminService().listFeedback(datasetId);
    setEntries(list);
    setError(null);
  }, [datasetId]);

  useEffect(() => {
    let active = true;
    createFirestoreAdminService()
      .listFeedback(datasetId)
      .then((list) => {
        if (!active) return;
        setEntries(list);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load feedback.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [datasetId]);

  const filtered = useMemo(() => {
    const locQ = locationFilter.trim().toLowerCase();
    return entries.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (locQ && !(item.locationId ?? '').toLowerCase().includes(locQ)) return false;
      return true;
    });
  }, [entries, statusFilter, typeFilter, locationFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.max(0, Math.min(page, pageCount - 1));
  const paged = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  // Stretch: group reports by location and type so admins see hotspots at a glance
  const groupedSummary = useMemo(() => {
    const map = new Map<
      string,
      { locationId: string; total: number; byType: Record<string, number> }
    >();
    for (const item of entries) {
      const locKey = item.locationId || '(General / Campus-wide)';
      const row = map.get(locKey) ?? { locationId: locKey, total: 0, byType: {} };
      row.total += 1;
      row.byType[item.type] = (row.byType[item.type] ?? 0) + 1;
      map.set(locKey, row);
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [entries]);

  const handleStatusChange = async (docId: string, nextStatus: FeedbackStatus) => {
    try {
      await createFirestoreAdminService().updateFeedbackStatus(
        datasetId,
        docId,
        nextStatus,
        admin?.uid ?? 'admin',
      );
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleDelete = async (docId: string) => {
    try {
      await createFirestoreAdminService().deleteFeedback(datasetId, docId);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-text">Feedback Inbox — {datasetId}</h1>
          <p className="text-xs text-text-muted">
            Visitor reports. Editors and Supervisors can update status; Supervisors can delete spam.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void reload()}
          className="rounded border border-border px-3 py-1.5 text-xs font-medium"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded border border-danger/40 bg-red-50 p-3 text-xs text-danger"
        >
          {error}
        </div>
      )}

      {groupedSummary.length > 0 && (
        <details className="rounded-[10px] border border-[var(--paper-edge)] bg-[var(--paper-soft)] p-3 text-xs">
          <summary className="cursor-pointer font-bold text-[var(--ink)]">
            Summary by Location &amp; Report Type ({entries.length} total)
          </summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-b border-[var(--paper-edge)] text-[var(--ink-muted)]">
                  <th className="py-1 pr-3">Location</th>
                  <th className="py-1 pr-3">Total</th>
                  <th className="py-1">Breakdown by Type</th>
                </tr>
              </thead>
              <tbody>
                {groupedSummary.slice(0, 12).map((row) => (
                  <tr key={row.locationId} className="border-b border-[var(--paper-edge)]/60">
                    <td className="py-1 pr-3 font-bold">
                      <code>{row.locationId}</code>
                    </td>
                    <td className="py-1 pr-3 font-bold">{row.total}</td>
                    <td className="py-1 text-[var(--ink-muted)]">
                      {Object.entries(row.byType)
                        .map(([t, n]) => `${t}: ${n}`)
                        .join(' · ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      <div className="flex flex-wrap gap-2">
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(0);
          }}
          className="rounded border border-border px-2 py-1.5 text-xs"
        >
          <option value="all">All statuses</option>
          {FeedbackStatusSchema.options.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(0);
          }}
          className="rounded border border-border px-2 py-1.5 text-xs"
        >
          <option value="all">All types</option>
          {FeedbackTypeSchema.options.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <input
          type="search"
          value={locationFilter}
          onChange={(e) => {
            setLocationFilter(e.target.value);
            setPage(0);
          }}
          placeholder="Filter by locationId..."
          className="rounded border border-border px-3 py-1.5 text-xs"
        />
      </div>

      {loading ? (
        <p className="text-sm text-text-muted">Loading feedback...</p>
      ) : paged.length === 0 ? (
        <p className="rounded border border-border p-4 text-sm text-text-muted">
          No matching feedback reports.
        </p>
      ) : (
        <ul className="space-y-2">
          {paged.map((item) => (
            <li key={item.docId} className="space-y-2 rounded border border-border p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-surface-muted px-2 py-0.5 font-semibold">
                    {item.type}
                  </span>
                  {item.locationId && <code>{item.locationId}</code>}
                  <span className="text-text-muted">lang: {item.lang}</span>
                  <span className="text-text-muted">{item.createdAt}</span>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label={`Status for ${item.docId}`}
                    value={item.status}
                    onChange={(e) =>
                      void handleStatusChange(item.docId, e.target.value as FeedbackStatus)
                    }
                    className="rounded border border-border px-2 py-1 text-xs"
                  >
                    {FeedbackStatusSchema.options.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  {isSupervisor && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(item.docId)}
                      className="rounded border border-danger/40 px-2 py-1 text-xs text-danger hover:bg-red-50"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
              <p className="text-sm text-text">{item.message}</p>
            </li>
          ))}
        </ul>
      )}

      {pageCount > 1 && (
        <div className="flex items-center justify-between text-xs">
          <button
            type="button"
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, Math.min(p, pageCount - 1) - 1))}
            className="rounded border px-2 py-1 disabled:opacity-40"
          >
            Prev
          </button>
          <span>
            Page {safePage + 1} / {pageCount}
          </span>
          <button
            type="button"
            disabled={safePage + 1 >= pageCount}
            onClick={() => setPage((p) => Math.min(pageCount - 1, Math.min(p, pageCount - 1) + 1))}
            className="rounded border px-2 py-1 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
