import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  createFirestoreAdminService,
  type DatasetSettingRecord,
} from '../../data/firestoreAdminService';
import { DatasetConfigSchema, isValidNewDatasetId } from '../../data/schemas';
import type { DatasetConfig } from '../../data/types';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '../../i18n/languages';
import { useAdminContext } from './AdminContext';
import { RequirePlatformOwner } from './AdminGuards';

export function PlatformDatasetsPage() {
  const { admin } = useAdminContext();
  const [datasets, setDatasets] = useState<DatasetSettingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Create/Edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [datasetId, setDatasetId] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [isDemo, setIsDemo] = useState(false);
  const [status, setStatus] = useState<'draft' | 'active'>('draft');
  const [languages, setLanguages] = useState<LanguageCode[]>(['en']);
  const [defaultLanguage, setDefaultLanguage] = useState<LanguageCode>('en');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [supName, setSupName] = useState('');
  const [supRole, setSupRole] = useState('Campus Information Supervisor');
  const [supEmail, setSupEmail] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [qrBaseUrl, setQrBaseUrl] = useState('https://example.invalid');
  const [saving, setSaving] = useState(false);

  const reload = useCallback(async () => {
    const svc = createFirestoreAdminService();
    const list = await svc.listAllDatasets();
    setDatasets(list);
  }, []);

  useEffect(() => {
    let active = true;
    createFirestoreAdminService()
      .listAllDatasets()
      .then((list) => {
        if (active) {
          setDatasets(list);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load datasets.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setDatasetId('');
    setNameEn('');
    setIsDemo(false);
    setStatus('draft');
    setLanguages(['en']);
    setDefaultLanguage('en');
    setTimezone('Asia/Kolkata');
    setSupName('');
    setSupRole('Campus Information Supervisor');
    setSupEmail('');
    setSupPhone('');
    setQrBaseUrl('https://example.invalid');
  };

  const startEdit = (ds: DatasetSettingRecord) => {
    setEditingId(ds.id);
    setDatasetId(ds.id);
    setNameEn(ds.name.en);
    setIsDemo(ds.isDemo);
    setStatus(ds.status);
    setLanguages([...ds.languages]);
    setDefaultLanguage(ds.defaultLanguage);
    setTimezone(ds.timezone);
    setSupName(ds.supervisor.name);
    setSupRole(ds.supervisor.role);
    setSupEmail(ds.supervisor.email);
    setSupPhone(ds.supervisor.phone);
    setQrBaseUrl(ds.qrBaseUrl);
    setError(null);
    setMessage(null);
  };

  const toggleLanguage = (code: LanguageCode) => {
    if (code === 'en') return; // English is always required
    setLanguages((prev) => {
      const next = prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code];
      if (!next.includes(defaultLanguage)) {
        setDefaultLanguage('en');
      }
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    const trimmedId = datasetId.trim().toLowerCase();
    if (!editingId && !isValidNewDatasetId(trimmedId)) {
      setError(
        'Dataset ID must be 3-30 lowercase letters, digits, or hyphens, and not a reserved word (admin, c, l, api, platform, assets, data, static).',
      );
      return;
    }

    const existing = editingId ? datasets.find((d) => d.id === editingId) : undefined;
    const config: DatasetConfig = {
      id: editingId ?? trimmedId,
      name: { ...(existing?.name ?? {}), en: nameEn.trim() },
      isDemo,
      status,
      languages,
      defaultLanguage,
      timezone: timezone.trim() || 'Asia/Kolkata',
      supervisor: {
        name: supName.trim() || 'Campus Supervisor',
        role: supRole.trim() || 'Supervisor',
        email: supEmail.trim() || 'supervisor@example.invalid',
        phone: supPhone.trim() || '+91 00000 00000',
      },
      qrBaseUrl: qrBaseUrl.trim() || 'https://example.invalid',
    };

    const parsed = DatasetConfigSchema.safeParse(config);
    if (!parsed.success) {
      setError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
      return;
    }

    setSaving(true);
    try {
      const svc = createFirestoreAdminService();
      if (editingId) {
        await svc.updateDatasetSettings(parsed.data, existing?.archived ?? false);
        setMessage(`Updated settings for "${editingId}".`);
      } else {
        await svc.createDataset(parsed.data, admin?.uid ?? 'owner');
        setMessage(`Created dataset "${parsed.data.id}".`);
        resetForm();
      }
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveToggle = async (ds: DatasetSettingRecord) => {
    setError(null);
    setMessage(null);
    try {
      const nextArchived = !ds.archived;
      await createFirestoreAdminService().updateDatasetSettings(
        { ...ds, status: nextArchived ? 'draft' : ds.status },
        nextArchived,
      );
      setMessage(`${nextArchived ? 'Archived' : 'Unarchived'} dataset "${ds.id}".`);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  return (
    <RequirePlatformOwner>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold text-text">Platform Datasets</h1>
            <p className="text-sm text-text-muted">
              Create isolated college datasets, update settings, or archive datasets. Dataset IDs
              are immutable after creation because they are printed in QR codes.
            </p>
          </div>
          <Link to="/admin" className="text-sm font-medium text-primary hover:underline">
            ← Back to Dataset Picker
          </Link>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-md border border-danger/40 bg-red-50 p-3 text-sm text-danger"
          >
            {error}
          </div>
        )}
        {message && (
          <div
            role="status"
            className="rounded-md border border-success/40 bg-green-50 p-3 text-sm text-success"
          >
            {message}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <section className="rounded-lg border border-border bg-surface p-4">
            <h2 className="text-base font-semibold text-text">All Datasets</h2>
            {loading ? (
              <p className="mt-3 text-sm text-text-muted">Loading...</p>
            ) : datasets.length === 0 ? (
              <p className="mt-3 text-sm text-text-muted">No datasets yet.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {datasets.map((ds) => (
                  <li
                    key={ds.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/admin/d/${ds.id}`}
                          className="font-semibold text-primary hover:underline"
                        >
                          {ds.name.en}
                        </Link>
                        {ds.isDemo && (
                          <span className="rounded bg-amber-50 px-2 py-0.5 text-xs text-warning">
                            demo
                          </span>
                        )}
                        <span className="rounded bg-surface-muted px-2 py-0.5 text-xs text-text-muted">
                          {ds.archived ? 'archived' : ds.status}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-text-muted">
                        ID: <code>{ds.id}</code> · {ds.languages.join(', ')} · {ds.timezone}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(ds)}
                        className="min-h-[36px] rounded border border-border px-3 py-1 text-xs font-medium hover:bg-surface-muted"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleArchiveToggle(ds)}
                        className="min-h-[36px] rounded border border-border px-3 py-1 text-xs font-medium hover:bg-surface-muted"
                      >
                        {ds.archived ? 'Restore' : 'Archive'}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-lg border border-border bg-surface p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-text">
                {editingId ? `Edit Settings: ${editingId}` : 'Create New Dataset'}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  + New Dataset
                </button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-text">
                  Dataset ID {editingId ? '(immutable)' : '*'}
                </label>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingId)}
                  value={datasetId}
                  onChange={(e) => setDatasetId(e.target.value)}
                  placeholder="my-college"
                  className="mt-1 w-full rounded border border-border px-3 py-2 text-sm disabled:bg-surface-muted"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-text">
                  Campus Name (English) *
                </label>
                <input
                  type="text"
                  required
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  placeholder="Example Engineering College"
                  className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-text">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'draft' | 'active')}
                    className="mt-1 w-full rounded border border-border px-2 py-2 text-sm"
                  >
                    <option value="draft">draft</option>
                    <option value="active">active</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-text">Time Zone</label>
                  <input
                    type="text"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isDemo}
                  onChange={(e) => setIsDemo(e.target.checked)}
                />
                <span>Demo dataset (shows demo banner &amp; allows TODO-VERIFY warning)</span>
              </label>

              <div>
                <span className="block text-xs font-medium text-text">
                  Languages (English required)
                </span>
                <div className="mt-1 flex flex-wrap gap-2">
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <label key={lang.code} className="inline-flex items-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={languages.includes(lang.code)}
                        disabled={lang.code === 'en'}
                        onChange={() => toggleLanguage(lang.code)}
                      />
                      <span>
                        {lang.englishLabel} ({lang.code})
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-text">Default Language</label>
                <select
                  value={defaultLanguage}
                  onChange={(e) => setDefaultLanguage(e.target.value as LanguageCode)}
                  className="mt-1 w-full rounded border border-border px-2 py-2 text-sm"
                >
                  {languages.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-text">Supervisor Name *</label>
                  <input
                    type="text"
                    required
                    value={supName}
                    onChange={(e) => setSupName(e.target.value)}
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-text">Supervisor Email *</label>
                  <input
                    type="email"
                    required
                    value={supEmail}
                    onChange={(e) => setSupEmail(e.target.value)}
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-text">Supervisor Role *</label>
                  <input
                    type="text"
                    required
                    value={supRole}
                    onChange={(e) => setSupRole(e.target.value)}
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-text">Supervisor Phone *</label>
                  <input
                    type="text"
                    required
                    value={supPhone}
                    onChange={(e) => setSupPhone(e.target.value)}
                    placeholder="+91 00000 00000"
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-text">QR Base URL *</label>
                <input
                  type="url"
                  required
                  value={qrBaseUrl}
                  onChange={(e) => setQrBaseUrl(e.target.value)}
                  className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] w-full rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
              >
                {saving ? 'Saving...' : editingId ? 'Save Dataset Settings' : 'Create Dataset'}
              </button>
            </form>
          </section>
        </div>
      </div>
    </RequirePlatformOwner>
  );
}
