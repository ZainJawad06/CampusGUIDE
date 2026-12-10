import { useMemo, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { createFirestoreAdminService } from '../../../data/firestoreAdminService';
import { NoticeSchema } from '../../../data/schemas';
import type { Location, Notice } from '../../../data/types';
import type { LanguageCode } from '../../../i18n/languages';
import { roleMeetsMinimum, useAdminContext } from '../AdminContext';
import { ConcurrencyBanner } from './components/ConcurrencyBanner';
import { IdPicker } from './components/IdPicker';
import { L10nField } from './components/L10nField';
import { useDraftCollection } from './useDraftCollection';

function formatIsoToLocalInput(iso: string, timeZone: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(ms));

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  const hh = get('hour') === '24' ? '00' : get('hour');
  return `${get('year')}-${get('month')}-${get('day')}T${hh}:${get('minute')}`;
}

function getTimeZoneOffsetString(timeZone: string, date: Date): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'longOffset',
    }).formatToParts(date);
    const tzName = parts.find((p) => p.type === 'timeZoneName')?.value ?? 'GMT+05:30';
    const match = /GMT([+-]\d{2}:\d{2})/.exec(tzName);
    if (match?.[1]) return match[1];
    if (tzName === 'GMT') return '+00:00';
  } catch {
    // Fallback
  }
  return '+05:30';
}

function localInputToIsoWithTz(localVal: string, timeZone: string): string {
  if (!localVal) return '';
  const base = localVal.length === 16 ? `${localVal}:00` : localVal;
  const approxDate = new Date(`${base}Z`);
  const offset = getTimeZoneOffsetString(
    timeZone,
    Number.isNaN(approxDate.getTime()) ? new Date() : approxDate,
  );
  return `${base}${offset}`;
}

export function NoticesEditorPage() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { admin, getDatasetRole } = useAdminContext();
  const isSupervisor = roleMeetsMinimum(getDatasetRole(datasetId), 'supervisor');
  const {
    config,
    items,
    loading,
    error: loadError,
    refresh,
  } = useDraftCollection(datasetId, 'notices');
  const { items: locWrappers } = useDraftCollection(datasetId, 'locations');

  const languages: readonly LanguageCode[] = config?.languages ?? ['en'];
  const timezone = config?.timezone ?? 'Asia/Kolkata';
  const locations = useMemo(
    () => locWrappers.map((w) => w.data as unknown as Location),
    [locWrappers],
  );

  const [showDeleted, setShowDeleted] = useState(false);
  const [editing, setEditing] = useState<Notice | null>(null);
  const [startLocal, setStartLocal] = useState('');
  const [endLocal, setEndLocal] = useState('');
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

  const saveNotice = async (forceOverwrite = false) => {
    if (!editing) return;
    setFormError(null);
    setConflictMsg(null);
    setStatusMsg(null);

    const startAt = localInputToIsoWithTz(startLocal, timezone);
    const endAt = localInputToIsoWithTz(endLocal, timezone);
    const candidate: Notice = {
      ...editing,
      id: editing.id.trim().toUpperCase(),
      startAt,
      endAt,
    };

    if (isCreating && items.some((w) => w.docId === candidate.id)) {
      setFormError(`Notice "${candidate.id}" already exists.`);
      return;
    }

    const parsed = NoticeSchema.safeParse(candidate);
    if (!parsed.success) {
      setFormError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
      return;
    }
    if (Date.parse(parsed.data.endAt) <= Date.parse(parsed.data.startAt)) {
      setFormError('endAt must be strictly after startAt.');
      return;
    }

    setSaving(true);
    try {
      const nextAt = await createFirestoreAdminService().saveDraftDoc(
        datasetId,
        'notices',
        { ...(parsed.data as unknown as Record<string, unknown>), deleted: false },
        admin?.uid ?? 'admin',
        { expectedUpdatedAt: loadedUpdatedAt, forceOverwrite },
      );
      setLoadedUpdatedAt(nextAt);
      setIsCreating(false);
      setEditing(parsed.data);
      setStatusMsg(`Saved draft notice "${parsed.data.id}".`);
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
    void saveNotice(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-text">Notices (Drafts)</h1>
          <p className="text-xs text-text-muted">
            Times edited in dataset timezone: <code>{timezone}</code>
          </p>
        </div>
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
              const nowIso = new Date().toISOString();
              const laterIso = new Date(Date.now() + 86400_000).toISOString();
              setEditing({
                id: 'NOT-',
                text: { en: '' },
                startAt: nowIso,
                endAt: laterIso,
                severity: 'info',
              });
              setStartLocal(formatIsoToLocalInput(nowIso, timezone));
              setEndLocal(formatIsoToLocalInput(laterIso, timezone));
              setIsCreating(true);
              setLoadedUpdatedAt(undefined);
              setFormError(null);
            }}
            className="rounded bg-primary px-3 py-1.5 text-xs font-semibold text-white"
          >
            + New Notice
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
                const n = w.data as unknown as Notice;
                return (
                  <li
                    key={w.docId}
                    className="flex items-start justify-between rounded border border-border p-2.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(structuredClone(n));
                        setStartLocal(formatIsoToLocalInput(n.startAt, timezone));
                        setEndLocal(formatIsoToLocalInput(n.endAt, timezone));
                        setIsCreating(false);
                        setLoadedUpdatedAt(w.updatedAt);
                        setFormError(null);
                        setConflictMsg(null);
                      }}
                      className="text-left"
                    >
                      <div className="font-semibold">
                        <code>{n.id}</code> · {n.severity}
                      </div>
                      <div className="line-clamp-2 text-text-muted">{n.text.en}</div>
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
                                  'notices',
                                  n.id,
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
                                  .purgeDeletedDraft(datasetId, 'notices', n.id)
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
                                'notices',
                                n.id,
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
              Select a notice or click <strong>+ New Notice</strong>.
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
                        const fresh = structuredClone(found.data as unknown as Notice);
                        setEditing(fresh);
                        setStartLocal(formatIsoToLocalInput(fresh.startAt, timezone));
                        setEndLocal(formatIsoToLocalInput(fresh.endAt, timezone));
                        setLoadedUpdatedAt(found.updatedAt);
                      } else {
                        setFormError(`Notice "${editing.id}" no longer exists on the server.`);
                      }
                    });
                  }}
                  onOverwrite={() => void saveNotice(true)}
                />
              )}
              {formError && (
                <div className="rounded border border-danger/40 bg-red-50 p-3 text-xs text-danger">
                  {formError}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-text">Notice ID *</label>
                  <input
                    type="text"
                    required
                    disabled={!isCreating}
                    value={editing.id}
                    onChange={(e) => setEditing({ ...editing, id: e.target.value.toUpperCase() })}
                    placeholder="NOT-EXAM-HOURS"
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-sm disabled:bg-surface-muted"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text">Severity *</label>
                  <select
                    value={editing.severity}
                    onChange={(e) =>
                      setEditing({ ...editing, severity: e.target.value as Notice['severity'] })
                    }
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
                  >
                    <option value="info">info</option>
                    <option value="warning">warning</option>
                  </select>
                </div>
              </div>

              <L10nField
                label="Notice Text"
                value={editing.text}
                languages={languages}
                required
                multiline
                onChange={(text) => setEditing({ ...editing, text })}
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-text">
                    Start ({timezone}) *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={startLocal}
                    onChange={(e) => setStartLocal(e.target.value)}
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text">
                    End ({timezone}) *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={endLocal}
                    onChange={(e) => setEndLocal(e.target.value)}
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <IdPicker
                label="Location Scope (optional; leave empty for campus-wide)"
                locations={locations}
                value={editing.locationId ?? ''}
                allowEmpty
                onChange={(val) =>
                  setEditing({
                    ...editing,
                    locationId: String(val) || undefined,
                  })
                }
              />

              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] rounded bg-primary px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Draft Notice'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
