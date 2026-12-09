import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  createFirestoreAdminService,
  type PublishLogRecord,
} from '../../data/firestoreAdminService';
import {
  computeCompleteness,
  type CompletenessResult,
} from '../../lib/completeness/computeCompleteness';
import { getFirebaseDb } from '../../lib/firebase/client';
import { BUNDLE_TYPES, loadFreshPublishPreview, type PublishSummary } from '../../lib/publish';
import { roleMeetsMinimum, useAdminContext } from './AdminContext';
import { ADMIN_CHILD_SECTIONS } from './adminRoutesMeta';

interface DashboardMetrics {
  datasetId: string;
  summary: PublishSummary | null;
  lastPublish: PublishLogRecord | null;
  newFeedbackCount: number;
  completeness: CompletenessResult | null;
}

export function AdminDashboardPage() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { user, isFirebaseEnabled, getDatasetRole } = useAdminContext();
  const role = getDatasetRole(datasetId);
  const visibleSections = ADMIN_CHILD_SECTIONS.filter((sec) =>
    roleMeetsMinimum(role, sec.minRole ?? 'editor'),
  );

  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);

  useEffect(() => {
    if (!isFirebaseEnabled || !datasetId) return;
    let active = true;

    const svc = createFirestoreAdminService();
    Promise.all([
      loadFreshPublishPreview(getFirebaseDb(), datasetId).catch(() => null),
      svc.listPublishLogs(datasetId).catch(() => []),
      svc.listFeedback(datasetId).catch(() => []),
      svc.getWizardState(datasetId).catch(() => ({ skippedSteps: {} })),
    ]).then(([preview, logs, feedback, wizardState]) => {
      if (!active) return;
      const completeness = preview
        ? computeCompleteness({
            datasetId,
            config: preview.draftConfig,
            locations: preview.collected.active.locations,
            emergency: preview.collected.active.emergency,
            overrides: preview.collected.active.overrides,
            journeys: preview.collected.active.journeys,
            situations: preview.collected.active.situations,
            ambiguity: preview.collected.active.ambiguity,
            skippedSteps: wizardState.skippedSteps,
          })
        : null;
      setMetrics({
        datasetId,
        summary: preview?.summary ?? null,
        lastPublish: logs[0] ?? null,
        newFeedbackCount: feedback.filter((f) => f.status === 'new').length,
        completeness,
      });
    });

    return () => {
      active = false;
    };
  }, [datasetId, isFirebaseEnabled]);

  const current = metrics?.datasetId === datasetId ? metrics : null;
  const pendingChangesCount = current?.summary
    ? BUNDLE_TYPES.reduce((acc, t) => {
        const d = current.summary!.diff.byType[t];
        return acc + d.added.length + d.changed.length + d.removed.length;
      }, 0) + (current.summary.diff.configChanged ? 1 : 0)
    : 0;

  return (
    <section aria-labelledby="admin-dashboard-title" className="space-y-6">
      <div>
        <h1 id="admin-dashboard-title" className="text-xl font-bold text-text">
          Dashboard — {datasetId}
        </h1>
        <p className="text-sm text-text-muted">
          Signed in as <strong>{user?.name}</strong> (role: <code>{role ?? user?.role}</code>).
        </p>
      </div>

      {current?.summary && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded border border-border p-3 text-xs">
            <div className="text-text-muted">Pending Draft Changes</div>
            <div className="mt-1 text-lg font-bold text-text">{pendingChangesCount}</div>
          </div>
          <div className="rounded border border-border p-3 text-xs">
            <div className="text-text-muted">New Feedback</div>
            <div className="mt-1 text-lg font-bold text-text">{current.newFeedbackCount}</div>
          </div>
          <div className="rounded border border-border p-3 text-xs">
            <div className="text-text-muted">Publish Warnings / Errors</div>
            <div className="mt-1 text-lg font-bold text-text">
              {current.summary.validation.warnings.length} warn ·{' '}
              {current.summary.validation.blockingErrors.length} err
            </div>
          </div>
          <div className="rounded border border-border p-3 text-xs">
            <div className="text-text-muted">Last Published</div>
            <div className="mt-1 text-xs font-semibold text-text">
              {current.lastPublish ? current.lastPublish.publishedAt : 'Never published'}
            </div>
          </div>
        </div>
      )}

      {current?.summary && (
        <div className="rounded border border-border bg-surface-muted p-3 text-xs">
          <strong>Active Draft Counts:</strong>{' '}
          {BUNDLE_TYPES.map((t) => `${t}: ${current.summary!.counts[t]}`).join(' · ')}
        </div>
      )}

      {current?.completeness && (
        <div className="rounded border border-border p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-text">
                Setup {current.completeness.percent}% complete
              </h2>
              <p className="text-xs text-text-muted">
                {current.completeness.steps
                  .map((s) => `${s.label}: ${s.status.replace('_', ' ')}`)
                  .join(' · ')}
              </p>
            </div>
            <Link
              to={`/admin/d/${datasetId}/setup`}
              className="rounded bg-primary px-3 py-1.5 text-xs font-semibold text-white"
            >
              Open Setup Wizard
            </Link>
          </div>
          <div
            role="progressbar"
            aria-valuenow={current.completeness.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2.5 w-full overflow-hidden rounded bg-surface-muted"
          >
            <div
              className="h-full bg-primary transition-all"
              style={{ width: `${current.completeness.percent}%` }}
            />
          </div>
          {current.completeness.issues.length > 0 && (
            <ul className="space-y-1 text-xs">
              {current.completeness.issues.map((issue, idx) => (
                <li key={idx} className="flex items-center justify-between gap-2">
                  <span
                    className={
                      issue.severity === 'error' ? 'text-red-700 font-medium' : 'text-amber-800'
                    }
                  >
                    {issue.message}
                  </span>
                  <Link to={issue.link} className="shrink-0 text-primary hover:underline">
                    Fix &rarr;
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {visibleSections.map((sec) => (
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
