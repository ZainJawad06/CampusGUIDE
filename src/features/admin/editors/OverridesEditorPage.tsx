import { useMemo, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { createFirestoreAdminService } from '../../../data/firestoreAdminService';
import { OverrideSchema } from '../../../data/schemas';
import type { Location, Override } from '../../../data/types';
import type { LanguageCode } from '../../../i18n/languages';
import { roleMeetsMinimum, useAdminContext } from '../AdminContext';
import { ConcurrencyBanner } from './components/ConcurrencyBanner';
import { IdPicker } from './components/IdPicker';
import { L10nField } from './components/L10nField';
import { DayTimingsRow } from './components/TimingsEditor';
import { useDraftCollection } from './useDraftCollection';

export function OverridesEditorPage() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { admin, getDatasetRole } = useAdminContext();
  const isSupervisor = roleMeetsMinimum(getDatasetRole(datasetId), 'supervisor');
  const {
    config,
    items,
    loading,
    error: loadError,
    refresh,
  } = useDraftCollection(datasetId, 'overrides');
  const { items: locWrappers } = useDraftCollection(datasetId, 'locations');

  const languages: readonly LanguageCode[] = config?.languages ?? ['en'];
  const locations = useMemo(
    () => locWrappers.map((w) => w.data as unknown as Location),
    [locWrappers],
  );

  const [showDeleted, setShowDeleted] = useState(false);
  const [editing, setEditing] = useState<Override | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [loadedUpdatedAt, setLoadedUpdatedAt] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const visible = useMemo(
    () => items.filter((w) => showDeleted || !w.deleted),
    [items, showDeleted],
  );

  const saveOverride = async (forceOverwrite = false) => {
    if (!editing) return;
    setFormError(null);
    setConflictMsg(null);
    setStatusMsg(null);

    const suggestedId = editing.id.trim() || `${editing.date}_${editing.scope || 'all'}`;
    const candidate: Override = {
      ...editing,
      id: suggestedId,
      hours: editing.type === 'closed' ? undefined : (editing.hours ?? []),
    };

    if (isCreating && items.some((w) => w.docId === candidate.id)) {
      setFormError(`Override "${candidate.id}" already exists.`);
      return;
    }

    const parsed = OverrideSchema.safeParse(candidate);
    if (!parsed.success) {
      setFormError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
      return;
    }
    if (parsed.data.type === 'special' && (!parsed.data.hours || parsed.data.hours.length === 0)) {
      setFormError('Special hours override requires at least one time interval.');
      return;
    }

    setSaving(true);
    try {
      const nextAt = await createFirestoreAdminService().saveDraftDoc(
        datasetId,
        'overrides',
        { ...(parsed.data as unknown as Record<string, unknown>), deleted: false },
        admin?.uid ?? 'admin',
        { expectedUpdatedAt: loadedUpdatedAt, forceOverwrite },
      );
      setLoadedUpdatedAt(nextAt);
      setIsCreating(false);
      setEditing(parsed.data);
      setStatusMsg(`Saved draft override "${parsed.data.id}".`);
      await refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Save failed.';
      if (msg.startsWith('CONFLICT:')) setConflictMsg(msg);
      else setFormError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void saveOverride(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-text">Holidays &amp; Exam Overrides (Drafts)</h1>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void refresh()}
            className="rounded border border-border px-3 py-1.5 text-xs"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              const today = new Date().toISOString().slice(0, 10);
              setEditing({
                id: `${today}_all`,
                date: today,
                scope: 'all',
                type: 'closed',
                reason: { en: '' },
              });
              setIsCreating(true);
              setLoadedUpdatedAt(undefined);
              setFormError(null);
            }}
            className="rounded bg-primary px-3 py-1.5 text-xs font-semibold text-white"
          >
            + New Override
          </button>
        </div>
      </div>

      {loadError && (
        <div className="rounded border border-danger/40 bg-red-50 p-3 text-xs text-danger">
          {loadError}
        </div>
      )}
      {statusMsg && (
        <div className="rounded border border-success/40 bg-green-50 p-3 text-xs text-success">
          {statusMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <div className="space-y-2">
          <label className="inline-flex items-center gap-1.5 text-xs">
            <input
              type="checkbox"
              checked={showDeleted}
              onChange={(e) => setShowDeleted(e.target.checked)}
            />
            <span>Show deleted</span>
          </label>
          {loading ? (
            <p className="text-xs text-text-muted">Loading...</p>
          ) : (
            <ul className="space-y-1.5">
              {visible.map((w) => {
                const ovr = w.data as unknown as Override;
                return (
                  <li
                    key={w.docId}
                    className="flex items-start justify-between rounded border border-border p-2.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(structuredClone(ovr));
                        setIsCreating(false);
                        setLoadedUpdatedAt(w.updatedAt);
                        setFormError(null);
                        setConflictMsg(null);
                      }}
                      className="text-left"
                    >
                      <div className="font-semibold">
                        {ovr.date} · {ovr.scope}
                      </div>
                      <div className="text-text-muted">
                        {ovr.type} — {ovr.reason.en}
                      </div>
                    </button>
                    <div className="flex flex-col items-end gap-1">
                      {w.deleted ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              void createFirestoreAdminService()
                                .setDraftDeleted(
                                  datasetId,
                                  'overrides',
                                  ovr.id,
                                  false,
                                  admin?.uid ?? 'admin',
                                )
                                .then(refresh)
                                .catch((err: unknown) =>
                                  setFormError(
                                    err instanceof Error ? err.message : 'Restore failed.',
                                  ),
                                )
                            }
                            className="text-primary hover:underline"
                          >
                            Restore
                          </button>
                          {isSupervisor && (
                            <button
                              type="button"
                              onClick={() =>
                                void createFirestoreAdminService()
                                  .purgeDeletedDraft(datasetId, 'overrides', ovr.id)
                                  .then(refresh)
                                  .catch((err: unknown) =>
                                    setFormError(
                                      err instanceof Error ? err.message : 'Purge failed.',
                                    ),
                                  )
                              }
                              className="text-danger hover:underline"
                            >
                              Purge
                            </button>
                          )}
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            void createFirestoreAdminService()
                              .setDraftDeleted(
                                datasetId,
                                'overrides',
                                ovr.id,
                                true,
                                admin?.uid ?? 'admin',
                              )
                              .then(refresh)
                              .catch((err: unknown) =>
                                setFormError(err instanceof Error ? err.message : 'Delete failed.'),
                              )
                          }
                          className="text-danger hover:underline"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div>
          {!editing ? (
            <div className="rounded border border-border bg-surface-muted p-6 text-sm text-text-muted">
              Select an override or click <strong>+ New Override</strong>.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {conflictMsg && (
                <ConcurrencyBanner
                  message={conflictMsg}
                  onReload={() => {
                    void refresh().then((docs) => {
                      const found = docs.find((d) => d.docId === editing.id);
                      setConflictMsg(null);
                      if (found) {
                        setEditing(structuredClone(found.data as unknown as Override));
                        setLoadedUpdatedAt(found.updatedAt);
                      } else {
                        setFormError(`Override "${editing.id}" no longer exists on the server.`);
                      }
                    });
                  }}
                  onOverwrite={() => void saveOverride(true)}
                />
              )}
              {formError && (
                <div className="rounded border border-danger/40 bg-red-50 p-3 text-xs text-danger">
                  {formError}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-text">Override ID *</label>
                  <input
                    type="text"
                    required
                    disabled={!isCreating}
                    value={editing.id}
                    onChange={(e) => setEditing({ ...editing, id: e.target.value })}
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-sm disabled:bg-surface-muted"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text">
                    Date (YYYY-MM-DD) *
                  </label>
                  <input
                    type="date"
                    required
                    value={editing.date}
                    onChange={(e) => {
                      const nextDate = e.target.value;
                      setEditing({
                        ...editing,
                        date: nextDate,
                        id: isCreating ? `${nextDate}_${editing.scope || 'all'}` : editing.id,
                      });
                    }}
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text">Type *</label>
                  <select
                    value={editing.type}
                    onChange={(e) => {
                      const t = e.target.value as Override['type'];
                      setEditing({
                        ...editing,
                        type: t,
                        hours:
                          t === 'special' ? (editing.hours ?? [['09:00', '14:00']]) : undefined,
                      });
                    }}
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
                  >
                    <option value="closed">closed</option>
                    <option value="special">special</option>
                  </select>
                </div>
              </div>

              <IdPicker
                label="Scope (all campus or specific location)"
                locations={locations}
                value={editing.scope}
                allowAll
                onChange={(val) => {
                  const nextScope = String(val) || 'all';
                  setEditing({
                    ...editing,
                    scope: nextScope,
                    id: isCreating ? `${editing.date}_${nextScope}` : editing.id,
                  });
                }}
              />

              {editing.type === 'special' && (
                <DayTimingsRow
                  label="Special Hours"
                  intervals={editing.hours ?? []}
                  onChange={(hours) => setEditing({ ...editing, hours })}
                />
              )}

              <L10nField
                label="Reason shown to visitors"
                value={editing.reason}
                languages={languages}
                required
                onChange={(reason) => setEditing({ ...editing, reason })}
              />

              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] rounded bg-primary px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Draft Override'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
