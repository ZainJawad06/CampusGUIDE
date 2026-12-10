import { useMemo, useState, type FormEvent } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { createFirestoreAdminService } from '../../../data/firestoreAdminService';
import { SituationSchema } from '../../../data/schemas';
import type { Location, Situation } from '../../../data/types';
import { isSupportedLanguage, type LanguageCode } from '../../../i18n/languages';
import { roleMeetsMinimum, useAdminContext } from '../AdminContext';
import { ConcurrencyBanner } from './components/ConcurrencyBanner';
import { IdPicker } from './components/IdPicker';
import { ListField } from './components/ListField';
import { TermMapField } from './components/TermMapField';
import { useDraftCollection } from './useDraftCollection';

const PAGE_SIZE = 15;

export function SituationsEditorPage() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const [searchParams] = useSearchParams();
  const prefillQuery = searchParams.get('prefillQuery') ?? '';
  const prefillLangRaw = searchParams.get('prefillLang') ?? 'en';
  const prefillLang: LanguageCode = isSupportedLanguage(prefillLangRaw) ? prefillLangRaw : 'en';

  const { admin, getDatasetRole } = useAdminContext();
  const isSupervisor = roleMeetsMinimum(getDatasetRole(datasetId), 'supervisor');
  const {
    config,
    items,
    loading,
    error: loadError,
    refresh,
  } = useDraftCollection(datasetId, 'situations');
  const { items: locWrappers } = useDraftCollection(datasetId, 'locations');

  const languages: readonly LanguageCode[] = config?.languages ?? ['en'];
  const locations = useMemo(
    () => locWrappers.map((w) => w.data as unknown as Location),
    [locWrappers],
  );

  const [search, setSearch] = useState('');
  const [showDeleted, setShowDeleted] = useState(false);
  const [page, setPage] = useState(0);

  const [editing, setEditing] = useState<Situation | null>(() =>
    prefillQuery
      ? {
          id: '',
          phrases: { [prefillLang]: [prefillQuery] },
          tags: [],
          locationIds: [],
          isEmergency: false,
        }
      : null,
  );
  const [isCreating, setIsCreating] = useState(() => Boolean(prefillQuery));
  const [loadedUpdatedAt, setLoadedUpdatedAt] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const prefillKey = `${prefillLang}::${prefillQuery}`;
  const [prevPrefillKey, setPrevPrefillKey] = useState(prefillKey);
  if (prefillKey !== prevPrefillKey) {
    setPrevPrefillKey(prefillKey);
    if (prefillQuery) {
      setEditing({
        id: '',
        phrases: { [prefillLang]: [prefillQuery] },
        tags: [],
        locationIds: [],
        isEmergency: false,
      });
      setIsCreating(true);
      setLoadedUpdatedAt(undefined);
      setFormError(null);
      setConflictMsg(null);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((w) => {
      if (!showDeleted && w.deleted) return false;
      const sit = w.data as unknown as Situation;
      if (!q) return true;
      if (sit.id.toLowerCase().includes(q)) return true;
      return Object.values(sit.phrases ?? {}).some(
        (arr) => Array.isArray(arr) && arr.some((p) => p.toLowerCase().includes(q)),
      );
    });
  }, [items, showDeleted, search]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.max(0, Math.min(page, pageCount - 1));
  const paged = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const saveSituation = async (forceOverwrite = false) => {
    if (!editing) return;
    setFormError(null);
    setConflictMsg(null);
    setStatusMsg(null);

    const candidate: Situation = { ...editing, id: editing.id.trim().toUpperCase() };
    if (isCreating && items.some((w) => w.docId === candidate.id)) {
      setFormError(`Situation "${candidate.id}" already exists.`);
      return;
    }

    const parsed = SituationSchema.safeParse(candidate);
    if (!parsed.success) {
      setFormError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
      return;
    }

    setSaving(true);
    try {
      const nextAt = await createFirestoreAdminService().saveDraftDoc(
        datasetId,
        'situations',
        { ...(parsed.data as unknown as Record<string, unknown>), deleted: false },
        admin?.uid ?? 'admin',
        { expectedUpdatedAt: loadedUpdatedAt, forceOverwrite },
      );
      setLoadedUpdatedAt(nextAt);
      setIsCreating(false);
      setEditing(parsed.data);
      setStatusMsg(`Saved draft situation "${parsed.data.id}".`);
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
    void saveSituation(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-text">Situations (Drafts)</h1>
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
                id: 'SIT-',
                phrases: {},
                tags: [],
                locationIds: [],
                isEmergency: false,
              });
              setIsCreating(true);
              setLoadedUpdatedAt(undefined);
              setFormError(null);
              setConflictMsg(null);
            }}
            className="rounded bg-primary px-3 py-1.5 text-xs font-semibold text-white"
          >
            + New Situation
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

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <div className="space-y-2">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search ID or phrase..."
            className="w-full rounded border border-border px-3 py-2 text-sm"
          />
          <label className="inline-flex items-center gap-1.5 text-xs">
            <input
              type="checkbox"
              checked={showDeleted}
              onChange={(e) => {
                setShowDeleted(e.target.checked);
                setPage(0);
              }}
            />
            <span>Show deleted</span>
          </label>

          {loading ? (
            <p className="text-xs text-text-muted">Loading...</p>
          ) : (
            <ul className="space-y-1.5">
              {paged.map((w) => {
                const sit = w.data as unknown as Situation;
                return (
                  <li
                    key={w.docId}
                    className="flex items-start justify-between rounded border border-border p-2.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(structuredClone(sit));
                        setIsCreating(false);
                        setLoadedUpdatedAt(w.updatedAt);
                        setFormError(null);
                        setConflictMsg(null);
                      }}
                      className="text-left"
                    >
                      <div className="font-semibold text-text">
                        <code>{sit.id}</code>
                        {sit.isEmergency && (
                          <span className="ml-1 rounded bg-red-100 px-1 text-[10px] text-danger">
                            emergency
                          </span>
                        )}
                      </div>
                      <div className="text-text-muted">
                        {(sit.phrases.en ?? [])[0] ?? '(no English phrase)'}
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
                                  'situations',
                                  sit.id,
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
                                  .purgeDeletedDraft(datasetId, 'situations', sit.id)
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
                                'situations',
                                sit.id,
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
                {safePage + 1} / {pageCount}
              </span>
              <button
                type="button"
                disabled={safePage + 1 >= pageCount}
                onClick={() =>
                  setPage((p) => Math.min(pageCount - 1, Math.min(p, pageCount - 1) + 1))
                }
                className="rounded border px-2 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>

        <div>
          {!editing ? (
            <div className="rounded border border-border bg-surface-muted p-6 text-sm text-text-muted">
              Select a situation or click <strong>+ New Situation</strong>.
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
                        setEditing(structuredClone(found.data as unknown as Situation));
                        setLoadedUpdatedAt(found.updatedAt);
                      } else {
                        setFormError(`Situation "${editing.id}" no longer exists on the server.`);
                      }
                    });
                  }}
                  onOverwrite={() => void saveSituation(true)}
                />
              )}
              {formError && (
                <div className="rounded border border-danger/40 bg-red-50 p-3 text-xs text-danger">
                  {formError}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-text">Situation ID *</label>
                  <input
                    type="text"
                    required
                    disabled={!isCreating}
                    value={editing.id}
                    onChange={(e) => setEditing({ ...editing, id: e.target.value.toUpperCase() })}
                    placeholder="SIT-HUNGRY"
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-sm disabled:bg-surface-muted"
                  />
                </div>
                <label className="mt-5 inline-flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={editing.isEmergency}
                    onChange={(e) => setEditing({ ...editing, isEmergency: e.target.checked })}
                  />
                  <span>Emergency situation (shows emergency banner)</span>
                </label>
              </div>

              <TermMapField
                label="Visitor Phrases (per language + romanised)"
                value={editing.phrases}
                languages={languages}
                onChange={(phrases) => setEditing({ ...editing, phrases })}
              />

              <ListField
                label="Tags"
                items={editing.tags}
                onChange={(tags) => setEditing({ ...editing, tags })}
                placeholder="food, lunch, canteen"
              />

              <IdPicker
                label="Ordered Matching Locations (first = best match)"
                locations={locations}
                value={editing.locationIds}
                multiple
                onChange={(next) => setEditing({ ...editing, locationIds: next as string[] })}
              />

              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] rounded bg-primary px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Draft Situation'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
