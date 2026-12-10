import { useMemo, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { createFirestoreAdminService } from '../../../data/firestoreAdminService';
import { AmbiguityGroupSchema } from '../../../data/schemas';
import type { AmbiguityGroup, Location } from '../../../data/types';
import type { LanguageCode } from '../../../i18n/languages';
import { roleMeetsMinimum, useAdminContext } from '../AdminContext';
import { ConcurrencyBanner } from './components/ConcurrencyBanner';
import { IdPicker } from './components/IdPicker';
import { L10nField } from './components/L10nField';
import { TermMapField } from './components/TermMapField';
import { useDraftCollection } from './useDraftCollection';

export function AmbiguityEditorPage() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { admin, getDatasetRole } = useAdminContext();
  const isSupervisor = roleMeetsMinimum(getDatasetRole(datasetId), 'supervisor');
  const {
    config,
    items,
    loading,
    error: loadError,
    refresh,
  } = useDraftCollection(datasetId, 'ambiguity');
  const { items: locWrappers } = useDraftCollection(datasetId, 'locations');

  const languages: readonly LanguageCode[] = config?.languages ?? ['en'];
  const locations = useMemo(
    () => locWrappers.map((w) => w.data as unknown as Location),
    [locWrappers],
  );

  const [search, setSearch] = useState('');
  const [showDeleted, setShowDeleted] = useState(false);
  const [editing, setEditing] = useState<AmbiguityGroup | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [loadedUpdatedAt, setLoadedUpdatedAt] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((w) => {
      if (!showDeleted && w.deleted) return false;
      const g = w.data as unknown as AmbiguityGroup;
      if (!q) return true;
      return (
        g.id.toLowerCase().includes(q) ||
        Object.values(g.terms ?? {}).some(
          (arr) => Array.isArray(arr) && arr.some((t) => t.toLowerCase().includes(q)),
        )
      );
    });
  }, [items, showDeleted, search]);

  const saveGroup = async (forceOverwrite = false) => {
    if (!editing) return;
    setFormError(null);
    setConflictMsg(null);
    setStatusMsg(null);

    const candidate: AmbiguityGroup = { ...editing, id: editing.id.trim().toUpperCase() };
    if (isCreating && items.some((w) => w.docId === candidate.id)) {
      setFormError(`Ambiguity group "${candidate.id}" already exists.`);
      return;
    }

    const parsed = AmbiguityGroupSchema.safeParse(candidate);
    if (!parsed.success) {
      setFormError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
      return;
    }

    setSaving(true);
    try {
      const nextAt = await createFirestoreAdminService().saveDraftDoc(
        datasetId,
        'ambiguity',
        { ...(parsed.data as unknown as Record<string, unknown>), deleted: false },
        admin?.uid ?? 'admin',
        { expectedUpdatedAt: loadedUpdatedAt, forceOverwrite },
      );
      setLoadedUpdatedAt(nextAt);
      setIsCreating(false);
      setEditing(parsed.data);
      setStatusMsg(`Saved draft ambiguity group "${parsed.data.id}".`);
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
    void saveGroup(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-text">Ambiguity Groups (Drafts)</h1>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void refresh()}
            className="rounded border border-border px-3 py-1.5 text-xs font-medium"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing({
                id: 'AMB-',
                terms: {},
                options: [
                  { locationId: '', difference: { en: '' } },
                  { locationId: '', difference: { en: '' } },
                ],
              });
              setIsCreating(true);
              setLoadedUpdatedAt(undefined);
              setFormError(null);
            }}
            className="rounded bg-primary px-3 py-1.5 text-xs font-semibold text-white"
          >
            + New Ambiguity Group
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
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID or terms..."
            className="w-full rounded border border-border px-3 py-2 text-sm"
          />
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
              {filtered.map((w) => {
                const g = w.data as unknown as AmbiguityGroup;
                return (
                  <li
                    key={w.docId}
                    className="flex items-start justify-between rounded border border-border p-2.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(structuredClone(g));
                        setIsCreating(false);
                        setLoadedUpdatedAt(w.updatedAt);
                        setFormError(null);
                        setConflictMsg(null);
                      }}
                      className="text-left"
                    >
                      <div className="font-semibold text-text">
                        <code>{g.id}</code>
                      </div>
                      <div className="text-text-muted">
                        {(g.terms.en ?? []).join(', ')} ({g.options.length} options)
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
                                  'ambiguity',
                                  g.id,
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
                                  .purgeDeletedDraft(datasetId, 'ambiguity', g.id)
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
                                'ambiguity',
                                g.id,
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
              Select an ambiguity group or click <strong>+ New Ambiguity Group</strong>.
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
                        setEditing(structuredClone(found.data as unknown as AmbiguityGroup));
                        setLoadedUpdatedAt(found.updatedAt);
                      } else {
                        setFormError(
                          `Ambiguity group "${editing.id}" no longer exists on the server.`,
                        );
                      }
                    });
                  }}
                  onOverwrite={() => void saveGroup(true)}
                />
              )}
              {formError && (
                <div className="rounded border border-danger/40 bg-red-50 p-3 text-xs text-danger">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-text">Group ID *</label>
                <input
                  type="text"
                  required
                  disabled={!isCreating}
                  value={editing.id}
                  onChange={(e) => setEditing({ ...editing, id: e.target.value.toUpperCase() })}
                  placeholder="AMB-LAB"
                  className="mt-1 w-full rounded border border-border px-3 py-2 text-sm disabled:bg-surface-muted"
                />
              </div>

              <TermMapField
                label="Ambiguous Trigger Terms (per language + romanised)"
                value={editing.terms}
                languages={languages}
                onChange={(terms) => setEditing({ ...editing, terms })}
              />

              <div className="space-y-3 rounded-md border border-border bg-surface-muted p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-text">
                    Candidate Options (minimum 2)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        options: [...editing.options, { locationId: '', difference: { en: '' } }],
                      })
                    }
                    className="rounded border border-primary/40 bg-surface px-2.5 py-1 text-xs font-semibold text-primary"
                  >
                    + Add Option
                  </button>
                </div>

                {editing.options.map((opt, idx) => (
                  <div key={idx} className="space-y-2 rounded border border-border bg-surface p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">Option #{idx + 1}</span>
                      <button
                        type="button"
                        disabled={editing.options.length <= 2}
                        onClick={() =>
                          setEditing({
                            ...editing,
                            options: editing.options.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-xs text-danger disabled:opacity-40"
                      >
                        Remove
                      </button>
                    </div>
                    <IdPicker
                      label="Option Location"
                      locations={locations}
                      value={opt.locationId}
                      onChange={(val) => {
                        const next = editing.options.map((o, i) =>
                          i === idx ? { ...o, locationId: String(val) } : o,
                        );
                        setEditing({ ...editing, options: next });
                      }}
                    />
                    <L10nField
                      label="One-line Difference"
                      value={opt.difference}
                      languages={languages}
                      required
                      onChange={(difference) => {
                        const next = editing.options.map((o, i) =>
                          i === idx ? { ...o, difference } : o,
                        );
                        setEditing({ ...editing, options: next });
                      }}
                    />
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] rounded bg-primary px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Draft Ambiguity Group'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
