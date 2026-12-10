import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { createFirestoreAdminService } from '../../../data/firestoreAdminService';
import { LOCATION_CATEGORIES, LocationIdSchema, LocationSchema } from '../../../data/schemas';
import type {
  AmbiguityGroup,
  Journey,
  Location,
  Notice,
  Override,
  Situation,
} from '../../../data/types';
import type { LanguageCode } from '../../../i18n/languages';
import { roleMeetsMinimum, useAdminContext } from '../AdminContext';
import { ConcurrencyBanner } from './components/ConcurrencyBanner';
import { ContactsEditor } from './components/ContactsEditor';
import { DocumentsEditor } from './components/DocumentsEditor';
import { IdPicker } from './components/IdPicker';
import { L10nField } from './components/L10nField';
import { ListField } from './components/ListField';
import { findLocationReferences, type LocationReferenceHit } from './components/referenceCheck';
import { TermMapField } from './components/TermMapField';
import { TimingsEditor } from './components/TimingsEditor';
import { countMissingL10nFields } from './components/translationAudit';
import { useDraftCollection } from './useDraftCollection';

const PAGE_SIZE = 15;

function makeEmptyLocation(): Location {
  return {
    id: '',
    category: 'academic',
    name: { en: '' },
    altNames: {},
    whereText: { en: '' },
    tags: [],
    timings: {
      weekly: { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] },
    },
    open24x7: false,
    contacts: [],
    documents: [],
    nearbyIds: [],
    reviewedBy: {},
    updatedAt: new Date().toISOString(),
    deleted: false,
  };
}

export function LocationsEditorPage() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const issueFilter = searchParams.get('filter') ?? '';
  const { admin, getDatasetRole } = useAdminContext();
  const isSupervisor = roleMeetsMinimum(getDatasetRole(datasetId), 'supervisor');
  const {
    config,
    items,
    loading,
    error: loadError,
    refresh,
  } = useDraftCollection(datasetId, 'locations');

  const languages: readonly LanguageCode[] = config?.languages ?? ['en'];

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [showDeleted, setShowDeleted] = useState(false);
  const [page, setPage] = useState(0);

  const [editing, setEditing] = useState<Location | null>(null);
  const [baselineSnapshot, setBaselineSnapshot] = useState<string>('');
  const [isCreating, setIsCreating] = useState(false);
  const [loadedUpdatedAt, setLoadedUpdatedAt] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const isDirty = Boolean(editing && JSON.stringify(editing) !== baselineSnapshot);

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const confirmDiscardUnsaved = (): boolean => {
    if (!isDirty) return true;
    return window.confirm('You have unsaved draft changes. Discard them and continue?');
  };

  const [deleteCandidate, setDeleteCandidate] = useState<{
    loc: Location;
    refs: LocationReferenceHit[];
  } | null>(null);

  const allLocations = useMemo(() => items.map((w) => w.data as unknown as Location), [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((w) => {
      const loc = w.data as unknown as Location;
      if (!showDeleted && w.deleted) return false;
      if (categoryFilter !== 'all' && loc.category !== categoryFilter) return false;
      if (issueFilter === 'missing-timings') {
        const hasTimings =
          loc.open24x7 ||
          Object.values(loc.timings?.weekly ?? {}).some(
            (arr) => Array.isArray(arr) && arr.length > 0,
          );
        if (hasTimings) return false;
      } else if (issueFilter.startsWith('missing-name-')) {
        const lang = issueFilter.replace('missing-name-', '') as LanguageCode;
        if (loc.name?.[lang]?.trim()) return false;
      } else if (issueFilter.startsWith('missing-where-')) {
        const lang = issueFilter.replace('missing-where-', '') as LanguageCode;
        if (loc.whereText?.[lang]?.trim()) return false;
      }
      if (!q) return true;
      return (
        loc.id.toLowerCase().includes(q) ||
        Object.values(loc.name ?? {}).some(
          (v) => typeof v === 'string' && v.toLowerCase().includes(q),
        )
      );
    });
  }, [items, showDeleted, categoryFilter, search, issueFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.max(0, Math.min(page, pageCount - 1));
  const paged = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const startCreate = () => {
    if (!confirmDiscardUnsaved()) return;
    const empty = makeEmptyLocation();
    setEditing(empty);
    setBaselineSnapshot(JSON.stringify(empty));
    setIsCreating(true);
    setLoadedUpdatedAt(undefined);
    setFormError(null);
    setConflictMsg(null);
    setStatusMsg(null);
  };

  const startEdit = (loc: Location, updatedAt?: string) => {
    if (!confirmDiscardUnsaved()) return;
    const clone = structuredClone(loc);
    setEditing(clone);
    setBaselineSnapshot(JSON.stringify(clone));
    setIsCreating(false);
    setLoadedUpdatedAt(updatedAt ?? loc.updatedAt);
    setFormError(null);
    setConflictMsg(null);
    setStatusMsg(null);
  };

  const saveLocation = async (forceOverwrite = false) => {
    if (!editing) return;
    setFormError(null);
    setConflictMsg(null);
    setStatusMsg(null);

    const candidate: Location = {
      ...editing,
      id: editing.id.trim().toUpperCase(),
      updatedAt: new Date().toISOString(),
    };

    if (isCreating) {
      if (!LocationIdSchema.safeParse(candidate.id).success) {
        setFormError('Invalid ID: use uppercase letters, digits, and hyphens (e.g. LIB-MAIN).');
        return;
      }
      if (allLocations.some((l) => l.id === candidate.id)) {
        setFormError(`A draft location with ID "${candidate.id}" already exists.`);
        return;
      }
    }

    const parsed = LocationSchema.safeParse(candidate);
    if (!parsed.success) {
      setFormError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
      return;
    }

    setSaving(true);
    try {
      const savedUpdatedAt = await createFirestoreAdminService().saveDraftDoc(
        datasetId,
        'locations',
        parsed.data as unknown as Record<string, unknown>,
        admin?.uid ?? 'admin',
        { expectedUpdatedAt: loadedUpdatedAt, forceOverwrite },
      );
      setLoadedUpdatedAt(savedUpdatedAt);
      setIsCreating(false);
      setEditing(parsed.data);
      setBaselineSnapshot(JSON.stringify(parsed.data));
      setStatusMsg(
        `Saved draft "${parsed.data.id}". Remember: a Supervisor must Publish for visitors to see changes.`,
      );
      await refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Save failed.';
      if (msg.startsWith('CONFLICT:')) {
        setConflictMsg(msg);
      } else {
        setFormError(msg);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void saveLocation(false);
  };

  const initiateSoftDelete = async (loc: Location) => {
    setFormError(null);
    try {
      const svc = createFirestoreAdminService();
      const [journeys, situations, ambiguity, notices, overrides] = await Promise.all([
        svc.listDraftDocs(datasetId, 'journeys'),
        svc.listDraftDocs(datasetId, 'situations'),
        svc.listDraftDocs(datasetId, 'ambiguity'),
        svc.listDraftDocs(datasetId, 'notices'),
        svc.listDraftDocs(datasetId, 'overrides'),
      ]);

      const refs = findLocationReferences(loc.id, {
        locations: allLocations,
        journeys: journeys.filter((x) => !x.deleted).map((x) => x.data as unknown as Journey),
        situations: situations.filter((x) => !x.deleted).map((x) => x.data as unknown as Situation),
        ambiguity: ambiguity
          .filter((x) => !x.deleted)
          .map((x) => x.data as unknown as AmbiguityGroup),
        notices: notices.filter((x) => !x.deleted).map((x) => x.data as unknown as Notice),
        overrides: overrides.filter((x) => !x.deleted).map((x) => x.data as unknown as Override),
      });

      setDeleteCandidate({ loc, refs });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to check references.');
    }
  };

  const confirmSoftDelete = async () => {
    if (!deleteCandidate) return;
    try {
      await createFirestoreAdminService().setDraftDeleted(
        datasetId,
        'locations',
        deleteCandidate.loc.id,
        true,
        admin?.uid ?? 'admin',
      );
      setStatusMsg(`Soft-deleted "${deleteCandidate.loc.id}".`);
      setDeleteCandidate(null);
      if (editing?.id === deleteCandidate.loc.id) setEditing(null);
      await refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to delete location.');
    }
  };

  const restoreLocation = async (id: string) => {
    try {
      await createFirestoreAdminService().setDraftDeleted(
        datasetId,
        'locations',
        id,
        false,
        admin?.uid ?? 'admin',
      );
      setStatusMsg(`Restored "${id}".`);
      await refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to restore location.');
    }
  };

  const purgeLocation = async (id: string) => {
    try {
      await createFirestoreAdminService().purgeDeletedDraft(datasetId, 'locations', id);
      setStatusMsg(`Permanently purged "${id}" from drafts.`);
      await refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to purge location.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-text">Locations (Drafts)</h1>
          <p className="text-xs text-text-muted">
            Edits save to drafts only. Non-deleted drafts are validated and published by a
            Supervisor.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void refresh()}
            className="min-h-[36px] rounded border border-border px-3 py-1.5 text-xs font-medium hover:bg-surface-muted"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={startCreate}
            className="min-h-[36px] rounded bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            + New Location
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

      {deleteCandidate && (
        <div className="space-y-3 rounded-md border border-danger/50 bg-red-50 p-4">
          <h2 className="text-sm font-bold text-danger">
            Soft-delete {deleteCandidate.loc.name.en} ({deleteCandidate.loc.id})?
          </h2>
          {deleteCandidate.refs.length === 0 ? (
            <p className="text-xs text-text">
              No other active draft items reference this location.
            </p>
          ) : (
            <div className="space-y-1">
              <p className="text-xs font-semibold text-danger">
                Where is this used ({deleteCandidate.refs.length} reference(s)) — Publish will block
                until these references are updated:
              </p>
              <ul className="list-disc pl-5 text-xs text-text">
                {deleteCandidate.refs.map((r, i) => (
                  <li key={i}>{r.detail}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void confirmSoftDelete()}
              className="rounded bg-danger px-3 py-1.5 text-xs font-semibold text-white"
            >
              Confirm Soft Delete
            </button>
            <button
              type="button"
              onClick={() => setDeleteCandidate(null)}
              className="rounded border border-border bg-surface px-3 py-1.5 text-xs"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="space-y-3">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search ID or name..."
            className="w-full rounded border border-border px-3 py-2 text-sm"
          />
          {issueFilter && (
            <div className="flex items-center justify-between rounded border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-950">
              <span>
                Filter: <code>{issueFilter}</code>
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = new URLSearchParams(searchParams);
                  next.delete('filter');
                  setSearchParams(next);
                  setPage(0);
                }}
                className="font-semibold underline"
              >
                Clear
              </button>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(0);
              }}
              className="rounded border border-border px-2 py-1.5 text-xs"
            >
              <option value="all">All categories</option>
              {LOCATION_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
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
          </div>

          {loading ? (
            <p className="text-xs text-text-muted">Loading locations...</p>
          ) : paged.length === 0 ? (
            <p className="text-xs text-text-muted">No matching locations.</p>
          ) : (
            <ul className="space-y-1.5">
              {paged.map((w) => {
                const loc = w.data as unknown as Location;
                const active = editing?.id === loc.id && !isCreating;
                const locAudit = countMissingL10nFields(
                  [
                    loc.name,
                    loc.whereText,
                    ...(loc.description ? [loc.description] : []),
                    ...loc.contacts.map((c) => c.label),
                    ...loc.documents.map((d) => d.label),
                  ],
                  languages,
                );
                return (
                  <li
                    key={w.docId}
                    className={`rounded-[10px] border p-2.5 text-xs ${
                      active
                        ? 'border-[var(--terracotta)] bg-[var(--paper-soft)]'
                        : 'border-[var(--paper-edge)] bg-[var(--paper)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(loc, w.updatedAt)}
                        className="cursor-pointer border-none bg-transparent p-0 text-left"
                      >
                        <div className="font-bold text-[var(--ink)]">
                          {loc.name.en}
                          {w.deleted && (
                            <span className="ml-1.5 rounded bg-[var(--terracotta)]/15 px-1.5 py-0.5 text-[10px] text-[var(--terracotta-ink)]">
                              deleted
                            </span>
                          )}
                        </div>
                        <div className="text-[var(--ink-muted)]">
                          <code>{loc.id}</code> · {loc.category}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {locAudit.totalMissingFields > 0 && (
                            <span className="rounded bg-[var(--ochre)]/15 px-1.5 py-0.5 text-[10px] font-bold text-[var(--ochre-ink)]">
                              {locAudit.totalMissingFields} translation missing
                            </span>
                          )}
                          {loc.verifiedAt ? (
                            <span className="rounded bg-[var(--olive)]/15 px-1.5 py-0.5 text-[10px] text-[var(--olive-ink)]">
                              Verified {loc.verifiedAt.slice(0, 10)}
                            </span>
                          ) : null}
                        </div>
                      </button>

                      <div className="flex flex-col items-end gap-1">
                        {w.deleted ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void restoreLocation(loc.id)}
                              className="text-[11px] font-medium text-primary hover:underline"
                            >
                              Restore
                            </button>
                            {isSupervisor && (
                              <button
                                type="button"
                                onClick={() => void purgeLocation(loc.id)}
                                className="text-[11px] font-medium text-danger hover:underline"
                              >
                                Purge
                              </button>
                            )}
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void initiateSoftDelete(loc)}
                            className="text-[11px] text-danger hover:underline"
                          >
                            Delete
                          </button>
                        )}
                      </div>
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
                className="rounded border border-border px-2 py-1 disabled:opacity-40"
              >
                Prev
              </button>
              <span>
                Page {safePage + 1} / {pageCount}
              </span>
              <button
                type="button"
                disabled={safePage + 1 >= pageCount}
                onClick={() =>
                  setPage((p) => Math.min(pageCount - 1, Math.min(p, pageCount - 1) + 1))
                }
                className="rounded border border-border px-2 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>

        <div>
          {!editing ? (
            <div className="rounded border border-border bg-surface-muted p-6 text-sm text-text-muted">
              Select a location from the list or click <strong>+ New Location</strong>.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {(() => {
                const editAudit = countMissingL10nFields(
                  [
                    editing.name,
                    editing.whereText,
                    ...(editing.description ? [editing.description] : []),
                    ...editing.contacts.map((c) => c.label),
                    ...editing.documents.map((d) => d.label),
                  ],
                  languages,
                );
                return (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--paper-edge)] bg-[var(--paper-soft)] p-3 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-[var(--ink)]">Translation status:</span>
                      {languages.map((lang) => {
                        const miss = editAudit.byLang[lang];
                        return (
                          <span
                            key={lang}
                            className={`rounded px-2 py-0.5 font-bold uppercase ${
                              miss > 0
                                ? 'bg-[var(--ochre)]/20 text-[var(--ochre-ink)]'
                                : 'bg-[var(--olive)]/15 text-[var(--olive-ink)]'
                            }`}
                          >
                            {lang}: {miss > 0 ? `${miss} missing` : 'ok'}
                          </span>
                        );
                      })}
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      {editing.verifiedAt
                        ? `Last verified: ${editing.verifiedAt.slice(0, 10)}${editing.verifiedBy ? ` by ${editing.verifiedBy}` : ''}`
                        : 'Not yet verified (stamped on Publish)'}
                      {isDirty ? ' · Unsaved changes' : ''}
                    </div>
                  </div>
                );
              })()}
              {conflictMsg && (
                <ConcurrencyBanner
                  message={conflictMsg}
                  onReload={() => {
                    void refresh().then((docs) => {
                      const found = docs.find((d) => d.docId === editing.id);
                      setConflictMsg(null);
                      if (found) {
                        const fresh = structuredClone(found.data as unknown as Location);
                        setEditing(fresh);
                        setBaselineSnapshot(JSON.stringify(fresh));
                        setLoadedUpdatedAt(found.updatedAt);
                      } else {
                        setFormError(`Location "${editing.id}" no longer exists on the server.`);
                      }
                    });
                  }}
                  onOverwrite={() => void saveLocation(true)}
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

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-text">Location ID *</label>
                  <input
                    type="text"
                    required
                    disabled={!isCreating}
                    value={editing.id}
                    onChange={(e) => setEditing({ ...editing, id: e.target.value.toUpperCase() })}
                    placeholder="LIB-MAIN"
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-sm disabled:bg-surface-muted"
                  />
                  <p className="mt-1 text-[11px] text-text-muted">
                    IDs are printed in QR codes and can never change; edit the display name instead.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-text">Category *</label>
                  <select
                    value={editing.category}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        category: e.target.value as Location['category'],
                      })
                    }
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
                  >
                    {LOCATION_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <L10nField
                label="Display Name"
                value={editing.name}
                languages={languages}
                required
                onChange={(name) => setEditing({ ...editing, name })}
              />

              <L10nField
                label="Where / Directions (block, floor, landmark)"
                value={editing.whereText}
                languages={languages}
                required
                multiline
                onChange={(whereText) => setEditing({ ...editing, whereText })}
              />

              <L10nField
                label="Description (optional)"
                value={editing.description}
                languages={languages}
                multiline
                onChange={(description) => {
                  const hasAny = Object.values(description).some(
                    (v) => typeof v === 'string' && v.trim(),
                  );
                  setEditing({ ...editing, description: hasAny ? description : undefined });
                }}
              />

              <TermMapField
                label="Alternative Names / Search Synonyms"
                value={editing.altNames}
                languages={languages}
                onChange={(altNames) => setEditing({ ...editing, altNames })}
              />

              <ListField
                label="Tags (search keywords)"
                items={editing.tags}
                onChange={(tags) => setEditing({ ...editing, tags })}
                placeholder="e.g. books, study, membership"
              />

              <TimingsEditor
                open24x7={editing.open24x7}
                timings={editing.timings}
                recordKey={editing.id}
                onChange={({ open24x7, timings }) => setEditing({ ...editing, open24x7, timings })}
              />

              <ContactsEditor
                contacts={editing.contacts}
                languages={languages}
                onChange={(contacts) => setEditing({ ...editing, contacts })}
              />

              <DocumentsEditor
                documents={editing.documents}
                languages={languages}
                onChange={(documents) => setEditing({ ...editing, documents })}
              />

              <IdPicker
                label="Nearby Locations"
                locations={allLocations}
                value={editing.nearbyIds}
                multiple
                excludeId={editing.id}
                onChange={(next) => setEditing({ ...editing, nearbyIds: next as string[] })}
              />

              <div className="space-y-2 rounded-md border border-border bg-surface p-3">
                <span className="block text-xs font-semibold text-text">
                  Translation Reviewed By (department/reviewer name per language)
                </span>
                <div className="grid gap-2 sm:grid-cols-2">
                  {languages.map((lang) => (
                    <div key={lang}>
                      <label className="block text-[11px] text-text-muted">
                        reviewedBy ({lang.toUpperCase()})
                      </label>
                      <input
                        type="text"
                        value={editing.reviewedBy[lang] ?? ''}
                        onChange={(e) => {
                          const next = { ...editing.reviewedBy };
                          const val = e.target.value.trim();
                          if (val) next[lang] = val;
                          else delete next[lang];
                          setEditing({ ...editing, reviewedBy: next });
                        }}
                        className="mt-0.5 w-full rounded border border-border px-2 py-1 text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] rounded bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  {saving ? 'Saving Draft...' : 'Save Draft'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (confirmDiscardUnsaved()) setEditing(null);
                  }}
                  className="min-h-[44px] rounded border border-border px-4 py-2 text-sm"
                >
                  Close
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
