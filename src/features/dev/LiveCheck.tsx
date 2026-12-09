import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DEFAULT_DATASET_ID } from '../../app/constants';
import { createFirestoreDataService } from '../../data/firestoreAdapter';
import { getText } from '../../data/schemas';
import type { DatasetData } from '../../data/types';

interface LiveState {
  datasetId: string;
  data: DatasetData | null;
  error: string | null;
}

export function LiveCheckPage() {
  const { datasetId = DEFAULT_DATASET_ID } = useParams<{ datasetId: string }>();
  const service = useMemo(() => createFirestoreDataService(), []);
  const [state, setState] = useState<LiveState | null>(null);
  const [events, setEvents] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    const unsubscribe = service.subscribeDataset(
      datasetId,
      (next) => {
        if (!active) return;
        setState({ datasetId, data: next, error: null });
        const msg = next
          ? `[${new Date().toLocaleTimeString()}] Received source=${next.meta.source}, version=${next.meta.version}`
          : `[${new Date().toLocaleTimeString()}] Dataset unavailable or inactive`;
        setEvents((prev) => [msg, ...prev].slice(0, 10));
      },
      (err) => {
        if (!active) return;
        setState({ datasetId, data: null, error: err.message });
        setEvents((prev) =>
          [`[${new Date().toLocaleTimeString()}] Error: ${err.message}`, ...prev].slice(0, 10),
        );
      },
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [datasetId, service]);

  const current = state?.datasetId === datasetId ? state : null;
  const data = current?.data ?? null;
  const error = current?.error ?? null;

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <span className="inline-block rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-warning">
            DEV ONLY · LIVE FIRESTORE CHECK
          </span>
          <h1 className="mt-1 text-2xl font-bold text-text">
            Live Dataset Monitor: <code>{datasetId}</code>
          </h1>
        </div>
        <Link to={`/admin/d/${datasetId}`} className="text-sm font-medium text-primary hover:underline">
          Open Admin Dashboard →
        </Link>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-danger/40 bg-red-50 p-3 text-sm text-danger">
          {error}
        </div>
      )}

      {!data ? (
        <p className="rounded-lg border border-border bg-surface p-4 text-sm text-text-muted">
          Waiting for dataset snapshot or bundled fallback...
        </p>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-surface p-4">
              <div className="text-xs font-medium text-text-muted">Source</div>
              <div className="mt-1 text-lg font-bold text-text" data-testid="live-source">
                {data.meta.source}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-surface p-4">
              <div className="text-xs font-medium text-text-muted">Published At</div>
              <div className="mt-1 text-sm font-semibold text-text">
                {data.meta.publishedAt ?? data.meta.updatedAt}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-surface p-4">
              <div className="text-xs font-medium text-text-muted">Campus Name</div>
              <div className="mt-1 text-sm font-semibold text-text">{getText(data.config.name, 'en')}</div>
            </div>
          </div>

          <section className="rounded-lg border border-border bg-surface p-4">
            <h2 className="text-sm font-semibold text-text">Bundle Versions &amp; Item Counts</h2>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-text-muted">Locations</dt>
                <dd className="font-semibold">
                  {data.locations.length} (v{data.meta.bundleVersions?.locations ?? '-'})
                </dd>
              </div>
              <div>
                <dt className="text-text-muted">Journeys</dt>
                <dd className="font-semibold">
                  {data.journeys.length} (v{data.meta.bundleVersions?.journeys ?? '-'})
                </dd>
              </div>
              <div>
                <dt className="text-text-muted">Situations</dt>
                <dd className="font-semibold">
                  {data.situations.length} (v{data.meta.bundleVersions?.situations ?? '-'})
                </dd>
              </div>
              <div>
                <dt className="text-text-muted">Ambiguity</dt>
                <dd className="font-semibold">
                  {data.ambiguity.length} (v{data.meta.bundleVersions?.ambiguity ?? '-'})
                </dd>
              </div>
              <div>
                <dt className="text-text-muted">Notices</dt>
                <dd className="font-semibold">
                  {data.notices.length} (v{data.meta.bundleVersions?.notices ?? '-'})
                </dd>
              </div>
              <div>
                <dt className="text-text-muted">Emergency</dt>
                <dd className="font-semibold">
                  {data.emergency.length} (v{data.meta.bundleVersions?.emergency ?? '-'})
                </dd>
              </div>
              <div>
                <dt className="text-text-muted">Overrides</dt>
                <dd className="font-semibold">
                  {data.overrides.length} (v{data.meta.bundleVersions?.overrides ?? '-'})
                </dd>
              </div>
            </dl>
          </section>
        </div>
      )}

      <section className="rounded-lg border border-border bg-surface p-4">
        <h2 className="text-sm font-semibold text-text">Subscription Event Log</h2>
        <ul className="mt-2 space-y-1 font-mono text-xs text-text-muted">
          {events.length === 0 ? <li>Listening for updates on {datasetId}...</li> : null}
          {events.map((ev, idx) => (
            <li key={idx}>{ev}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}
