import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  createFirestoreAdminService,
  type StoredSearchLog,
} from '../../data/firestoreAdminService';
import { SUPPORTED_LANGUAGES } from '../../i18n/languages';
import { aggregateSearchLogs } from './searchLogUtils';

export function SearchLogPage() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const [rawLogs, setRawLogs] = useState<StoredSearchLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [langFilter, setLangFilter] = useState<string>('all');
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());

  const reload = useCallback(async () => {
    const list = await createFirestoreAdminService().listSearchLogs(datasetId);
    setRawLogs(list);
    setError(null);
  }, [datasetId]);

  useEffect(() => {
    let active = true;
    createFirestoreAdminService()
      .listSearchLogs(datasetId)
      .then((list) => {
        if (!active) return;
        setRawLogs(list);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load search log.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [datasetId]);

  const grouped = useMemo(() => {
    const all = aggregateSearchLogs(rawLogs);
    if (langFilter === 'all') return all;
    return all.filter((g) => g.lang === langFilter);
  }, [rawLogs, langFilter]);

  const toggleKey = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const visibleSelectedKeys = useMemo(
    () => new Set(grouped.filter((g) => selectedKeys.has(g.key)).map((g) => g.key)),
    [grouped, selectedKeys],
  );
  const visibleSelectedCount = visibleSelectedKeys.size;

  const handleDeleteSelected = async () => {
    const svc = createFirestoreAdminService();
    const toDelete = grouped.filter((g) => visibleSelectedKeys.has(g.key)).flatMap((g) => g.docIds);

    try {
      await Promise.all(toDelete.map((id) => svc.deleteSearchLogEntry(datasetId, id)));
      setSelectedKeys((prev) => {
        const next = new Set(prev);
        for (const key of visibleSelectedKeys) next.delete(key);
        return next;
      });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-text">Unanswered Search Log — {datasetId}</h1>
          <p className="text-xs text-text-muted">
            Zero-result visitor searches grouped by normalized query and language.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void reload()}
            className="rounded border border-border px-3 py-1.5 text-xs font-medium"
          >
            Refresh
          </button>
          {visibleSelectedCount > 0 && (
            <button
              type="button"
              onClick={() => void handleDeleteSelected()}
              className="rounded bg-danger px-3 py-1.5 text-xs font-semibold text-white"
            >
              Delete Selected ({visibleSelectedCount})
            </button>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded border border-danger/40 bg-red-50 p-3 text-xs text-danger"
        >
          {error}
        </div>
      )}

      <div className="flex items-center gap-2">
        <select
          value={langFilter}
          onChange={(e) => setLangFilter(e.target.value)}
          className="rounded border border-border px-2 py-1.5 text-xs"
        >
          <option value="all">All languages</option>
          {SUPPORTED_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.englishLabel} ({l.code})
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="text-sm text-text-muted">Loading search logs...</p>
      ) : grouped.length === 0 ? (
        <p className="rounded border border-border p-4 text-sm text-text-muted">
          No unanswered search queries logged.
        </p>
      ) : (
        <ul className="space-y-2">
          {grouped.map((g) => (
            <li
              key={g.key}
              className="flex flex-wrap items-center justify-between gap-2 rounded border border-border p-3 text-xs"
            >
              <label className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={selectedKeys.has(g.key)}
                  onChange={() => toggleKey(g.key)}
                />
                <div>
                  <div className="text-sm font-semibold text-text">{g.displayQuery}</div>
                  <div className="text-text-muted">
                    lang: <code>{g.lang}</code> · count: <strong>{g.count}</strong> · last seen:{' '}
                    {g.lastSeen}
                  </div>
                </div>
              </label>

              <Link
                to={`/admin/d/${datasetId}/situations?prefillQuery=${encodeURIComponent(
                  g.displayQuery,
                )}&prefillLang=${g.lang}`}
                className="rounded border border-primary/40 px-2.5 py-1 text-xs font-medium text-primary hover:bg-blue-50"
              >
                Create situation from this query →
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
