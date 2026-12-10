import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { createFirestoreAdminService } from '../../../data/firestoreAdminService';
import { DatasetConfigSchema } from '../../../data/schemas';
import type { DatasetConfig } from '../../../data/types';
import type { LanguageCode } from '../../../i18n/languages';
import { useAdminContext } from '../AdminContext';
import { ConcurrencyBanner } from './components/ConcurrencyBanner';
import { L10nField } from './components/L10nField';

export function SettingsEditorPage() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { admin } = useAdminContext();
  const [config, setConfig] = useState<DatasetConfig | null>(null);
  const [loadedUpdatedAt, setLoadedUpdatedAt] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await createFirestoreAdminService().getDraftConfig(datasetId);
    setConfig(res?.config ?? null);
    setLoadedUpdatedAt(res?.updatedAt);
    setError(null);
  }, [datasetId]);

  useEffect(() => {
    let active = true;
    createFirestoreAdminService()
      .getDraftConfig(datasetId)
      .then((res) => {
        if (!active) return;
        setConfig(res?.config ?? null);
        setLoadedUpdatedAt(res?.updatedAt);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load draft settings.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [datasetId]);

  const save = async (forceOverwrite = false) => {
    if (!config) return;
    setError(null);
    setConflictMsg(null);
    setMessage(null);

    const parsed = DatasetConfigSchema.safeParse(config);
    if (!parsed.success) {
      setError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
      return;
    }

    setSaving(true);
    try {
      const nextAt = await createFirestoreAdminService().saveDraftConfig(
        datasetId,
        parsed.data,
        admin?.uid ?? 'admin',
        forceOverwrite ? undefined : loadedUpdatedAt,
      );
      setLoadedUpdatedAt(nextAt);
      setConfig(parsed.data);
      setMessage('Saved draft settings. Publish to update live campus config.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Save failed.';
      if (msg.startsWith('CONFLICT:')) setConflictMsg(msg);
      else setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void save(false);
  };

  if (loading) {
    return <p className="text-sm text-text-muted">Loading draft settings...</p>;
  }

  if (!config) {
    return (
      <p className="text-sm text-danger">
        Draft configuration not found for dataset <code>{datasetId}</code>.
      </p>
    );
  }

  const isPlaceholderUrl = config.qrBaseUrl.includes('example.invalid');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-text">Dataset Settings (Draft Config)</h1>
          <p className="text-xs text-text-muted">
            Dataset ID (<code>{config.id}</code>), languages ({config.languages.join(', ')}), and
            timezone (<code>{config.timezone}</code>) are managed by the Platform Owner.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded border border-border px-3 py-1.5 text-xs font-medium"
        >
          Refresh
        </button>
      </div>

      {isPlaceholderUrl && (
        <div
          role="alert"
          className="rounded-md border border-warning/50 bg-amber-50 p-3 text-sm text-warning"
        >
          <strong>Placeholder QR Base URL detected:</strong> <code>{config.qrBaseUrl}</code>. Update
          this to your real Firebase Hosting domain before printing QR stickers.
        </div>
      )}

      {conflictMsg && (
        <ConcurrencyBanner
          message={conflictMsg}
          onReload={() => void load().then(() => setConflictMsg(null))}
          onOverwrite={() => void save(true)}
        />
      )}
      {error && (
        <div
          role="alert"
          className="rounded border border-danger/40 bg-red-50 p-3 text-xs text-danger"
        >
          {error}
        </div>
      )}
      {message && (
        <div
          role="status"
          className="rounded border border-success/40 bg-green-50 p-3 text-xs text-success"
        >
          {message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <L10nField
          label="Campus Display Name"
          value={config.name}
          languages={config.languages as LanguageCode[]}
          required
          onChange={(name) => setConfig({ ...config, name })}
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-text">Default Language</label>
            <select
              value={config.defaultLanguage}
              onChange={(e) =>
                setConfig({ ...config, defaultLanguage: e.target.value as LanguageCode })
              }
              className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
            >
              {config.languages.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-text">QR Base URL *</label>
            <input
              type="url"
              required
              value={config.qrBaseUrl}
              onChange={(e) => setConfig({ ...config, qrBaseUrl: e.target.value })}
              className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
            />
          </div>
        </div>

        <fieldset className="space-y-3 rounded-md border border-border p-3">
          <legend className="px-1 text-xs font-semibold text-text">
            Supervisor Contact Card (shown to visitors)
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-text">Name *</label>
              <input
                type="text"
                required
                value={config.supervisor.name}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    supervisor: { ...config.supervisor, name: e.target.value },
                  })
                }
                className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-text">Role *</label>
              <input
                type="text"
                required
                value={config.supervisor.role}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    supervisor: { ...config.supervisor, role: e.target.value },
                  })
                }
                className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-text">Email *</label>
              <input
                type="email"
                required
                value={config.supervisor.email}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    supervisor: { ...config.supervisor, email: e.target.value },
                  })
                }
                className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-text">Phone *</label>
              <input
                type="text"
                required
                value={config.supervisor.phone}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    supervisor: { ...config.supervisor, phone: e.target.value },
                  })
                }
                className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
              />
            </div>
          </div>
        </fieldset>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] rounded bg-primary px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Draft Settings'}
        </button>
      </form>
    </div>
  );
}
