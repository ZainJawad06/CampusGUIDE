import { useMemo, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { createFirestoreAdminService } from '../../../data/firestoreAdminService';
import { EmergencyContactSchema } from '../../../data/schemas';
import type { EmergencyContact } from '../../../data/types';
import type { LanguageCode } from '../../../i18n/languages';
import { roleMeetsMinimum, useAdminContext } from '../AdminContext';
import { ConcurrencyBanner } from './components/ConcurrencyBanner';
import { L10nField } from './components/L10nField';
import { useDraftCollection } from './useDraftCollection';

const ICON_OPTIONS = ['shield', 'medical', 'ambulance', 'phone', 'fire', 'help'] as const;

export function EmergencyEditorPage() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { admin, getDatasetRole } = useAdminContext();
  const isSupervisor = roleMeetsMinimum(getDatasetRole(datasetId), 'supervisor');
  const {
    config,
    items,
    loading,
    error: loadError,
    refresh,
  } = useDraftCollection(datasetId, 'emergency');

  const languages: readonly LanguageCode[] = config?.languages ?? ['en'];
  const [showDeleted, setShowDeleted] = useState(false);
  const [editing, setEditing] = useState<EmergencyContact | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [loadedUpdatedAt, setLoadedUpdatedAt] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const visible = useMemo(
    () =>
      items
        .filter((w) => showDeleted || !w.deleted)
        .sort(
          (a, b) =>
            ((a.data as unknown as EmergencyContact).order ?? 0) -
            ((b.data as unknown as EmergencyContact).order ?? 0),
        ),
    [items, showDeleted],
  );

  const saveContact = async (forceOverwrite = false) => {
    if (!editing) return;
    setFormError(null);
    setConflictMsg(null);
    setStatusMsg(null);

    const candidate: EmergencyContact = {
      ...editing,
      id: editing.id.trim().toUpperCase(),
      order: Number(editing.order),
    };
    if (isCreating && items.some((w) => w.docId === candidate.id)) {
      setFormError(`Emergency contact "${candidate.id}" already exists.`);
      return;
    }

    const parsed = EmergencyContactSchema.safeParse(candidate);
    if (!parsed.success) {
      setFormError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
      return;
    }

    setSaving(true);
    try {
      const nextAt = await createFirestoreAdminService().saveDraftDoc(
        datasetId,
        'emergency',
        { ...(parsed.data as unknown as Record<string, unknown>), deleted: false },
        admin?.uid ?? 'admin',
        { expectedUpdatedAt: loadedUpdatedAt, forceOverwrite },
      );
      setLoadedUpdatedAt(nextAt);
      setIsCreating(false);
      setEditing(parsed.data);
      setStatusMsg(`Saved draft emergency contact "${parsed.data.id}".`);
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
    void saveContact(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-text">Emergency Contacts (Drafts)</h1>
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
              setEditing({
                id: 'EMG-',
                label: { en: '' },
                phone: '',
                order: visible.length + 1,
                icon: 'phone',
              });
              setIsCreating(true);
              setLoadedUpdatedAt(undefined);
              setFormError(null);
            }}
            className="rounded bg-primary px-3 py-1.5 text-xs font-semibold text-white"
          >
            + New Emergency Contact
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
                const em = w.data as unknown as EmergencyContact;
                return (
                  <li
                    key={w.docId}
                    className="flex items-start justify-between rounded border border-border p-2.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(structuredClone(em));
                        setIsCreating(false);
                        setLoadedUpdatedAt(w.updatedAt);
                        setFormError(null);
                        setConflictMsg(null);
                      }}
                      className="text-left"
                    >
                      <div className="font-semibold">
                        #{em.order} · {em.label.en}
                      </div>
                      <div className="text-text-muted">
                        <code>{em.id}</code> · {em.phone}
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
                                  'emergency',
                                  em.id,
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
                                  .purgeDeletedDraft(datasetId, 'emergency', em.id)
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
                                'emergency',
                                em.id,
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
              Select a contact or click <strong>+ New Emergency Contact</strong>.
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
                        setEditing(structuredClone(found.data as unknown as EmergencyContact));
                        setLoadedUpdatedAt(found.updatedAt);
                      } else {
                        setFormError(
                          `Emergency contact "${editing.id}" no longer exists on the server.`,
                        );
                      }
                    });
                  }}
                  onOverwrite={() => void saveContact(true)}
                />
              )}
              {formError && (
                <div className="rounded border border-danger/40 bg-red-50 p-3 text-xs text-danger">
                  {formError}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-text">ID *</label>
                  <input
                    type="text"
                    required
                    disabled={!isCreating}
                    value={editing.id}
                    onChange={(e) => setEditing({ ...editing, id: e.target.value.toUpperCase() })}
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-sm disabled:bg-surface-muted"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text">Phone *</label>
                  <input
                    type="text"
                    required
                    value={editing.phone}
                    onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                    placeholder="+91 00000 00901"
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text">Sort Order *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editing.order}
                    onChange={(e) => setEditing({ ...editing, order: Number(e.target.value) })}
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text">Icon *</label>
                  <select
                    value={editing.icon}
                    onChange={(e) => setEditing({ ...editing, icon: e.target.value })}
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
                  >
                    {ICON_OPTIONS.map((ic) => (
                      <option key={ic} value={ic}>
                        {ic}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <L10nField
                label="Display Label"
                value={editing.label}
                languages={languages}
                required
                onChange={(label) => setEditing({ ...editing, label })}
              />

              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] rounded bg-primary px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Draft Contact'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
