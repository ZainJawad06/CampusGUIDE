import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  createFirestoreAdminService,
  type PublishLogRecord,
} from '../../data/firestoreAdminService';
import { useDialogFocusTrap } from '../../lib/a11y/useDialogFocusTrap';
import { getFirebaseDb } from '../../lib/firebase/client';
import {
  BUNDLE_TYPES,
  loadFreshPublishPreview,
  runPublish,
  type PublishSummary,
} from '../../lib/publish';
import { useAdminContext } from './AdminContext';
import { RequireDatasetRole } from './AdminGuards';
import { summariseMissingTranslations } from './editors/components/translationAudit';
import { exportLiveSnapshotZip } from './snapshotZip';

function getIssueLink(datasetId: string, collection: string): string {
  if (collection === 'config') return `/admin/d/${datasetId}/settings`;
  return `/admin/d/${datasetId}/${collection}`;
}

export function PublishPage() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { admin } = useAdminContext();

  const [summary, setSummary] = useState<PublishSummary | null>(null);
  const [missingAudit, setMissingAudit] = useState<{
    itemsWithMissingCount: number;
    byLang: Record<string, number>;
  } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const confirmDialogRef = useRef<HTMLDivElement | null>(null);
  useDialogFocusTrap(confirmOpen, confirmDialogRef, () => setConfirmOpen(false));
  const [logs, setLogs] = useState<PublishLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [todoAck, setTodoAck] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const db = getFirebaseDb();
    const [preview, publishLogs] = await Promise.all([
      loadFreshPublishPreview(db, datasetId),
      createFirestoreAdminService().listPublishLogs(datasetId),
    ]);
    setSummary(preview.summary);
    setMissingAudit(summariseMissingTranslations(preview.collected, preview.draftConfig.languages));
    setLogs(publishLogs);
    setError(null);
  }, [datasetId]);

  useEffect(() => {
    let active = true;
    const db = getFirebaseDb();
    Promise.all([
      loadFreshPublishPreview(db, datasetId),
      createFirestoreAdminService().listPublishLogs(datasetId),
    ])
      .then(([preview, publishLogs]) => {
        if (!active) return;
        setSummary(preview.summary);
        setMissingAudit(
          summariseMissingTranslations(preview.collected, preview.draftConfig.languages),
        );
        setLogs(publishLogs);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load publish preview.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [datasetId]);

  const handleRefresh = async () => {
    setLoading(true);
    setSuccessMsg(null);
    setTodoAck(false);
    try {
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refresh failed.');
    } finally {
      setLoading(false);
    }
  };

  const handlePublish = async () => {
    if (!summary || !admin) return;
    setError(null);
    setSuccessMsg(null);
    setPublishing(true);
    try {
      const res = await runPublish(
        getFirebaseDb(),
        datasetId,
        { uid: admin.uid, name: admin.name },
        { acknowledgeDemoTodoVerify: todoAck },
      );
      setSuccessMsg(
        `Published successfully at ${res.publishedAt}. Updated versions: ${JSON.stringify(res.versions)}`,
      );
      setTodoAck(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publish failed.');
    } finally {
      setPublishing(false);
    }
  };

  const handleExportSnapshot = async () => {
    setError(null);
    setExporting(true);
    try {
      const { zipBytes } = await exportLiveSnapshotZip(getFirebaseDb(), datasetId);
      const copy = new Uint8Array(zipBytes.byteLength);
      copy.set(zipBytes);
      const blob = new Blob([copy.buffer], { type: 'application/zip' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${datasetId}-snapshot.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Snapshot export failed.');
    } finally {
      setExporting(false);
    }
  };

  const canClickPublish = Boolean(
    summary && summary.canPublish && (!summary.requiresTodoAck || todoAck) && !publishing,
  );

  return (
    <RequireDatasetRole min="supervisor">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-text">Review &amp; Publish — {datasetId}</h1>
            <p className="text-xs text-text-muted">
              Validates fresh server drafts, shows all draft-vs-live changes, and publishes bundles
              in one atomic transaction.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleRefresh()}
              className="rounded border border-border px-3 py-1.5 text-xs font-medium hover:bg-surface-muted"
            >
              Re-check Drafts
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportSnapshot()}
              className="rounded border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text hover:bg-surface-muted disabled:opacity-60"
            >
              {exporting ? 'Exporting Zip...' : 'Export Live Snapshot (.zip)'}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded border border-danger/40 bg-red-50 p-3 text-sm text-danger"
          >
            {error}
          </div>
        )}
        {successMsg && (
          <div
            role="status"
            className="rounded border border-success/40 bg-green-50 p-3 text-sm text-success"
          >
            {successMsg}
          </div>
        )}

        {loading || !summary ? (
          <p className="text-sm text-text-muted">Validating fresh server drafts...</p>
        ) : (
          <>
            <section className="grid gap-3 sm:grid-cols-4">
              {BUNDLE_TYPES.map((type) => (
                <div key={type} className="rounded border border-border p-3 text-xs">
                  <div className="font-semibold capitalize text-text">{type}</div>
                  <div className="mt-1 text-base font-bold text-text">{summary.counts[type]}</div>
                  <div className="text-text-muted">
                    {summary.softDeletedCounts[type]} soft-deleted
                  </div>
                </div>
              ))}
            </section>

            {summary.validation.todoVerifyHits.length > 0 && (
              <section
                className={`space-y-2 rounded-md border p-4 text-xs ${
                  summary.isDemo ? 'border-warning/60 bg-amber-50' : 'border-danger/60 bg-red-50'
                }`}
              >
                <h2 className="text-sm font-bold text-text">
                  TODO-VERIFY Markers Found ({summary.validation.todoVerifyHits.length})
                </h2>
                <p>
                  {summary.isDemo
                    ? 'This is a DEMO dataset. Confirm below before publishing with TODO-VERIFY markers.'
                    : 'Publish is BLOCKED for non-demo datasets while any field contains TODO-VERIFY.'}
                </p>
                <ul className="list-disc pl-5">
                  {summary.validation.todoVerifyHits.map((hit, idx) => (
                    <li key={idx}>
                      <Link
                        to={getIssueLink(datasetId, hit.collection)}
                        className="font-semibold text-primary hover:underline"
                      >
                        {hit.collection}/{hit.id}
                      </Link>{' '}
                      (<code>{hit.field}</code>): &ldquo;{hit.value}&rdquo;
                    </li>
                  ))}
                </ul>
                {summary.isDemo && (
                  <label className="mt-2 inline-flex items-center gap-2 font-semibold text-text">
                    <input
                      type="checkbox"
                      checked={todoAck}
                      onChange={(e) => setTodoAck(e.target.checked)}
                    />
                    <span>I understand this demo dataset still contains TODO-VERIFY markers</span>
                  </label>
                )}
              </section>
            )}

            {summary.validation.blockingErrors.length > 0 && (
              <section className="space-y-2 rounded-md border border-danger/50 bg-red-50 p-4">
                <h2 className="text-sm font-bold text-danger">
                  Blocking Errors ({summary.validation.blockingErrors.length}) — Must Fix Before
                  Publish
                </h2>
                <ul className="list-disc space-y-1 pl-5 text-xs text-danger">
                  {summary.validation.blockingErrors.map((errItem, idx) => (
                    <li key={idx}>
                      <Link
                        to={getIssueLink(datasetId, errItem.collection)}
                        className="font-semibold underline"
                      >
                        {errItem.collection}/{errItem.id}
                      </Link>{' '}
                      (<code>{errItem.field}</code>): {errItem.message}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {summary.validation.warnings.length > 0 && (
              <section className="space-y-2 rounded-md border border-warning/40 bg-amber-50 p-4">
                <h2 className="text-sm font-bold text-warning">
                  Warnings ({summary.validation.warnings.length})
                </h2>
                <ul className="list-disc space-y-1 pl-5 text-xs text-text">
                  {summary.validation.warnings.slice(0, 30).map((w, idx) => (
                    <li key={idx}>
                      <Link
                        to={getIssueLink(datasetId, w.collection)}
                        className="font-medium text-primary hover:underline"
                      >
                        {w.collection}/{w.id}
                      </Link>
                      : {w.message}
                    </li>
                  ))}
                  {summary.validation.warnings.length > 30 && (
                    <li className="text-text-muted">
                      ...and {summary.validation.warnings.length - 30} more warning(s).
                    </li>
                  )}
                </ul>
              </section>
            )}

            <section className="space-y-3 rounded-md border border-border p-4">
              <h2 className="text-sm font-bold text-text">Draft vs. Live Changes</h2>
              {!summary.hasChanges ? (
                <p className="text-sm text-text-muted">
                  Nothing to publish — live data matches drafts.
                </p>
              ) : (
                <div className="space-y-2 text-xs">
                  {summary.diff.configChanged && (
                    <p>
                      <strong>Config changed:</strong>{' '}
                      {summary.diff.configChangedFields.join(', ') || 'initial config'}
                    </p>
                  )}
                  {BUNDLE_TYPES.map((type) => {
                    const d = summary.diff.byType[type];
                    if (!d.hasChanges) return null;
                    return (
                      <div key={type} className="rounded bg-surface-muted p-2">
                        <strong className="capitalize">{type}:</strong> {d.added.length} added
                        {d.added.length > 0 ? ` (${d.added.join(', ')})` : ''}, {d.changed.length}{' '}
                        changed
                        {d.changed.length > 0
                          ? ` (${d.changed.map((c) => `${c.id}[${c.changedFields.join(',')}]`).join('; ')})`
                          : ''}
                        , {d.removed.length} removed
                        {d.removed.length > 0 ? ` (${d.removed.join(', ')})` : ''}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-2">
                <button
                  type="button"
                  disabled={!canClickPublish}
                  onClick={() => setConfirmOpen(true)}
                  className="min-h-[44px] rounded bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
                >
                  {publishing
                    ? 'Publishing...'
                    : !summary.hasChanges
                      ? 'Nothing to publish'
                      : 'Review Summary & Publish'}
                </button>
              </div>
            </section>

            {confirmOpen && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
                role="dialog"
                aria-modal="true"
                aria-labelledby="publish-confirm-title"
              >
                <div
                  ref={confirmDialogRef}
                  tabIndex={-1}
                  className="w-full max-w-lg space-y-4 rounded-[14px] border border-[var(--paper-edge)] bg-[var(--paper)] p-5 text-[var(--ink)] shadow-[var(--shadow)]"
                >
                  <h2 id="publish-confirm-title" className="pi-serif text-[24px] text-[var(--ink)]">
                    Confirm Publish Summary
                  </h2>
                  <div className="space-y-2 rounded-[10px] border border-[var(--paper-edge)] bg-[var(--paper-soft)] p-3 text-xs">
                    <div>
                      <strong>Items changed:</strong>{' '}
                      {BUNDLE_TYPES.reduce((acc, t) => {
                        const d = summary.diff.byType[t];
                        return acc + d.added.length + d.changed.length + d.removed.length;
                      }, 0) + (summary.diff.configChanged ? 1 : 0)}
                    </div>
                    <div>
                      <strong>Items with missing translations:</strong>{' '}
                      {missingAudit?.itemsWithMissingCount ?? 0}
                      {missingAudit && missingAudit.itemsWithMissingCount > 0 ? (
                        <span className="ml-1 text-[var(--ochre-ink)]">
                          (
                          {Object.entries(missingAudit.byLang)
                            .filter(([, n]) => n > 0)
                            .map(([l, n]) => `${l.toUpperCase()}: ${n}`)
                            .join(', ')}
                          )
                        </span>
                      ) : null}
                    </div>
                    <div>
                      <strong>Validation:</strong> {summary.validation.blockingErrors.length}{' '}
                      blocking errors · {summary.validation.warnings.length} warnings
                    </div>
                  </div>

                  <p className="text-xs text-[var(--ink-muted)]">
                    Publishing updates the live bundles immediately for all visitors and stamps{' '}
                    <code>verifiedAt</code> and <code>verifiedBy</code> on changed items.
                  </p>

                  <div className="flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmOpen(false)}
                      className="min-h-[44px] rounded-[10px] border border-[var(--paper-edge)] bg-[var(--paper-soft)] px-4 py-2 text-xs font-bold"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={!canClickPublish}
                      onClick={() => {
                        setConfirmOpen(false);
                        void handlePublish();
                      }}
                      className="min-h-[44px] rounded-[10px] bg-[var(--terracotta)] px-5 py-2 text-xs font-bold text-[var(--cream-text)] hover:bg-[var(--terracotta-hover)] disabled:opacity-50"
                    >
                      {publishing ? 'Publishing...' : 'Confirm & Publish'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <section className="space-y-2">
              <h2 className="text-sm font-bold text-text">Publish History</h2>
              {logs.length === 0 ? (
                <p className="text-xs text-text-muted">No publish history yet.</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {logs.slice(0, 10).map((log) => (
                    <li key={log.docId} className="rounded border border-border p-2.5">
                      <div className="font-semibold text-text">
                        {log.publishedAt} — by {log.publishedBy.name}
                      </div>
                      <div className="text-text-muted">
                        Versions: {JSON.stringify(log.versions)} · Warnings: {log.warningsAccepted}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </RequireDatasetRole>
  );
}
