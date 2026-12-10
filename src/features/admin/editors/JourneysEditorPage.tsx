import { useMemo, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { createFirestoreAdminService } from '../../../data/firestoreAdminService';
import { JourneySchema, USER_ROLES } from '../../../data/schemas';
import type { Journey, JourneyStep, Location, UserRole } from '../../../data/types';
import type { LanguageCode } from '../../../i18n/languages';
import { roleMeetsMinimum, useAdminContext } from '../AdminContext';
import { ConcurrencyBanner } from './components/ConcurrencyBanner';
import { IdPicker } from './components/IdPicker';
import { L10nField } from './components/L10nField';
import { useDraftCollection } from './useDraftCollection';

export function JourneysEditorPage() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { admin, getDatasetRole } = useAdminContext();
  const isSupervisor = roleMeetsMinimum(getDatasetRole(datasetId), 'supervisor');
  const {
    config,
    items,
    loading,
    error: loadError,
    refresh,
  } = useDraftCollection(datasetId, 'journeys');
  const { items: locWrappers } = useDraftCollection(datasetId, 'locations');

  const languages: readonly LanguageCode[] = config?.languages ?? ['en'];
  const locations = useMemo(
    () => locWrappers.map((w) => w.data as unknown as Location),
    [locWrappers],
  );

  const [showDeleted, setShowDeleted] = useState(false);
  const [editing, setEditing] = useState<Journey | null>(null);
  const [loadedUpdatedAt, setLoadedUpdatedAt] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const byRole = useMemo(() => new Map(items.map((w) => [w.docId as UserRole, w])), [items]);

  const startRole = (role: UserRole) => {
    const existing = byRole.get(role);
    setFormError(null);
    setConflictMsg(null);
    setStatusMsg(null);
    if (existing) {
      setEditing(structuredClone(existing.data as unknown as Journey));
      setLoadedUpdatedAt(existing.updatedAt);
    } else {
      setEditing({
        role,
        title: { en: '' },
        steps: [{ order: 1, locationId: locations.find((l) => !l.deleted)?.id ?? '' }],
      });
      setLoadedUpdatedAt(undefined);
    }
  };

  const reindexSteps = (steps: JourneyStep[]): JourneyStep[] =>
    steps.map((s, idx) => ({ ...s, order: idx + 1 }));

  const saveJourney = async (forceOverwrite = false) => {
    if (!editing) return;
    setFormError(null);
    setConflictMsg(null);
    setStatusMsg(null);

    const normalized: Journey = {
      ...editing,
      steps: reindexSteps(editing.steps),
    };

    const parsed = JourneySchema.safeParse(normalized);
    if (!parsed.success) {
      setFormError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
      return;
    }

    setSaving(true);
    try {
      const nextAt = await createFirestoreAdminService().saveDraftDoc(
        datasetId,
        'journeys',
        { ...(parsed.data as unknown as Record<string, unknown>), deleted: false },
        admin?.uid ?? 'admin',
        { expectedUpdatedAt: loadedUpdatedAt, forceOverwrite },
      );
      setLoadedUpdatedAt(nextAt);
      setEditing(parsed.data);
      setStatusMsg(`Saved draft journey for "${parsed.data.role}".`);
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
    void saveJourney(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-text">Journeys / First-Day Checklists (Drafts)</h1>
          <p className="text-xs text-text-muted">
            One checklist per role (student, parent, visitor, applicant).
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-1.5 text-xs">
            <input
              type="checkbox"
              checked={showDeleted}
              onChange={(e) => setShowDeleted(e.target.checked)}
            />
            <span>Show deleted</span>
          </label>
          <button
            type="button"
            onClick={() => void refresh()}
            className="rounded border border-border px-3 py-1.5 text-xs font-medium hover:bg-surface-muted"
          >
            Refresh
          </button>
        </div>
      </div>

      {loadError && (
        <div
          role="alert"
          className="rounded border border-danger/40 bg-red-50 p-3 text-sm text-danger"
        >
          {loadError}
        </div>
      )}
      {statusMsg && (
        <div
          role="status"
          className="rounded border border-success/40 bg-green-50 p-3 text-sm text-success"
        >
          {statusMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <div className="space-y-2">
          {loading ? (
            <p className="text-xs text-text-muted">Loading...</p>
          ) : (
            USER_ROLES.map((role) => {
              const w = byRole.get(role);
              if (w?.deleted && !showDeleted) {
                return (
                  <div
                    key={role}
                    className="rounded border border-border p-2.5 text-xs text-text-muted"
                  >
                    <code>{role}</code> (soft-deleted)
                  </div>
                );
              }
              const journey = w?.data as unknown as Journey | undefined;
              return (
                <div
                  key={role}
                  className={`flex items-center justify-between rounded border p-2.5 text-xs ${
                    editing?.role === role ? 'border-primary bg-blue-50/40' : 'border-border'
                  }`}
                >
                  <button type="button" onClick={() => startRole(role)} className="text-left">
                    <div className="font-semibold text-text">
                      {role.toUpperCase()}
                      {w?.deleted && (
                        <span className="ml-1 rounded bg-red-100 px-1 text-[10px] text-danger">
                          deleted
                        </span>
                      )}
                    </div>
                    <div className="text-text-muted">
                      {journey ? `${journey.steps.length} step(s)` : 'Not created yet'}
                    </div>
                  </button>

                  {w && (
                    <div className="flex flex-col items-end gap-1">
                      {w.deleted ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              void createFirestoreAdminService()
                                .setDraftDeleted(
                                  datasetId,
                                  'journeys',
                                  role,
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
                                  .purgeDeletedDraft(datasetId, 'journeys', role)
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
                                'journeys',
                                role,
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
                  )}
                </div>
              );
            })
          )}
        </div>

        <div>
          {!editing ? (
            <div className="rounded border border-border bg-surface-muted p-6 text-sm text-text-muted">
              Select a role on the left to edit or create its first-day checklist.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {conflictMsg && (
                <ConcurrencyBanner
                  message={conflictMsg}
                  onReload={() => {
                    void refresh().then((docs) => {
                      const found = docs.find((d) => d.docId === editing.role);
                      setConflictMsg(null);
                      if (found) {
                        setEditing(structuredClone(found.data as unknown as Journey));
                        setLoadedUpdatedAt(found.updatedAt);
                      } else {
                        setFormError(`Journey "${editing.role}" no longer exists on the server.`);
                      }
                    });
                  }}
                  onOverwrite={() => void saveJourney(true)}
                />
              )}
              {formError && (
                <div
                  role="alert"
                  className="rounded border border-danger/40 bg-red-50 p-3 text-xs text-danger"
                >
                  {formError}
                </div>
              )}

              <div className="text-sm font-semibold text-text">
                Editing role: <code>{editing.role}</code>
              </div>

              <L10nField
                label="Journey Title"
                value={editing.title}
                languages={languages}
                required
                onChange={(title) => setEditing({ ...editing, title })}
              />

              <div className="space-y-3 rounded-md border border-border bg-surface-muted p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-text">
                    Ordered Steps ({editing.steps.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        steps: reindexSteps([
                          ...editing.steps,
                          { order: editing.steps.length + 1, locationId: '' },
                        ]),
                      })
                    }
                    className="rounded border border-primary/40 bg-surface px-2.5 py-1 text-xs font-semibold text-primary"
                  >
                    + Add Step
                  </button>
                </div>

                {editing.steps.map((step, idx) => (
                  <div key={idx} className="space-y-2 rounded border border-border bg-surface p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-text">Step #{idx + 1}</span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            const copy = [...editing.steps];
                            const tmp = copy[idx]!;
                            copy[idx] = copy[idx - 1]!;
                            copy[idx - 1] = tmp;
                            setEditing({ ...editing, steps: reindexSteps(copy) });
                          }}
                          className="rounded border border-border px-2 py-0.5 text-xs disabled:opacity-40"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={idx === editing.steps.length - 1}
                          onClick={() => {
                            const copy = [...editing.steps];
                            const tmp = copy[idx]!;
                            copy[idx] = copy[idx + 1]!;
                            copy[idx + 1] = tmp;
                            setEditing({ ...editing, steps: reindexSteps(copy) });
                          }}
                          className="rounded border border-border px-2 py-0.5 text-xs disabled:opacity-40"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          disabled={editing.steps.length <= 1}
                          onClick={() =>
                            setEditing({
                              ...editing,
                              steps: reindexSteps(editing.steps.filter((_, i) => i !== idx)),
                            })
                          }
                          className="rounded border border-danger/40 px-2 py-0.5 text-xs text-danger disabled:opacity-40"
                        >
                          Remove
                        </button>
                      </div>
                    </div>

                    <IdPicker
                      label="Destination Location"
                      locations={locations}
                      value={step.locationId}
                      onChange={(val) => {
                        const nextSteps = editing.steps.map((s, i) =>
                          i === idx ? { ...s, locationId: String(val) } : s,
                        );
                        setEditing({ ...editing, steps: nextSteps });
                      }}
                    />

                    <L10nField
                      label="Step Note (optional)"
                      value={step.note}
                      languages={languages}
                      onChange={(note) => {
                        const hasAny = Object.values(note).some(
                          (v) => typeof v === 'string' && v.trim(),
                        );
                        const nextSteps = editing.steps.map((s, i) =>
                          i === idx ? { ...s, note: hasAny ? note : undefined } : s,
                        );
                        setEditing({ ...editing, steps: nextSteps });
                      }}
                    />
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] rounded bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Draft Journey'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
