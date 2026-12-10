import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { loadDatasetForCsvExport } from '../../data/csvExportLoader';
import { createFirestoreAdminService } from '../../data/firestoreAdminService';
import type { DatasetConfig, Location } from '../../data/types';
import { getLanguageMeta, type LanguageCode } from '../../i18n/languages';
import {
  buildQrLocationUrl,
  clampQrSizeCm,
  generateQrDataUrl,
  isLocalOrDevQrDomain,
  isPlaceholderQrDomain,
  pickDefaultLocalLanguage,
} from '../../lib/qr/qrSheet';
import { useAdminContext } from './AdminContext';

interface QrItem {
  location: Location;
  isPublished: boolean;
  url: string;
  dataUrl: string;
}

export function QrSheetPage() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { isFirebaseEnabled } = useAdminContext();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [liveConfig, setLiveConfig] = useState<DatasetConfig | null>(null);
  const [publishedLocations, setPublishedLocations] = useState<Location[]>([]);
  const [draftLocations, setDraftLocations] = useState<Location[]>([]);

  const [includeDrafts, setIncludeDrafts] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [qrSizeCm, setQrSizeCm] = useState<number>(4.5);
  const [localLang, setLocalLang] = useState<LanguageCode | ''>('');
  const [qrImages, setQrImages] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isFirebaseEnabled || !datasetId) return;
    let active = true;
    const svc = createFirestoreAdminService();

    Promise.all([
      loadDatasetForCsvExport(datasetId, 'published').catch(() => null),
      loadDatasetForCsvExport(datasetId, 'drafts', { includeDeleted: false }).catch(() => null),
      svc.getDraftConfig(datasetId).catch(() => null),
    ])
      .then(([pub, drafts, draftCfgRes]) => {
        if (!active) return;
        const cfg = pub?.config ?? drafts?.config ?? draftCfgRes?.config ?? null;
        setLiveConfig(pub?.config ?? cfg);
        const pubLocs = [...(pub?.data.locations ?? [])];
        const drLocs = [...(drafts?.data.locations ?? [])];
        setPublishedLocations(pubLocs);
        setDraftLocations(drLocs);
        setSelectedIds(new Set(pubLocs.map((l) => l.id)));
        if (cfg) {
          const defLocal = pickDefaultLocalLanguage(cfg.languages);
          setLocalLang(defLocal ?? '');
        }
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load locations for QR sheet.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [datasetId, isFirebaseEnabled]);

  const effectiveLocations = useMemo(() => {
    const pubMap = new Map(publishedLocations.map((l) => [l.id, l]));
    if (!includeDrafts) {
      return publishedLocations.map((l) => ({ location: l, isPublished: true }));
    }
    const merged: Array<{ location: Location; isPublished: boolean }> = publishedLocations.map(
      (l) => ({ location: l, isPublished: true }),
    );
    for (const d of draftLocations) {
      if (!pubMap.has(d.id) && !d.deleted) {
        merged.push({ location: d, isPublished: false });
      }
    }
    return merged;
  }, [publishedLocations, draftLocations, includeDrafts]);

  const qrBaseUrl = liveConfig?.qrBaseUrl ?? '';
  const placeholderBlocked = isPlaceholderQrDomain(qrBaseUrl);
  const localOrDevWarn = !placeholderBlocked && isLocalOrDevQrDomain(qrBaseUrl);
  const clampedCm = clampQrSizeCm(qrSizeCm);

  useEffect(() => {
    let active = true;
    if (!qrBaseUrl || effectiveLocations.length === 0) return;
    Promise.all(
      effectiveLocations.map(async ({ location }) => {
        const url = buildQrLocationUrl(qrBaseUrl, datasetId, location.id);
        const dataUrl = await generateQrDataUrl(url);
        return [location.id, dataUrl] as const;
      }),
    )
      .then((pairs) => {
        if (!active) return;
        setQrImages(Object.fromEntries(pairs));
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to generate QR codes.');
      });
    return () => {
      active = false;
    };
  }, [effectiveLocations, qrBaseUrl, datasetId]);

  const selectedItems: QrItem[] = useMemo(
    () =>
      effectiveLocations
        .filter(({ location }) => selectedIds.has(location.id))
        .map(({ location, isPublished }) => ({
          location,
          isPublished,
          url: buildQrLocationUrl(qrBaseUrl, datasetId, location.id),
          dataUrl: qrImages[location.id] ?? '',
        })),
    [effectiveLocations, selectedIds, qrBaseUrl, datasetId, qrImages],
  );

  const categories = useMemo(
    () => Array.from(new Set(effectiveLocations.map((e) => e.location.category))).sort(),
    [effectiveLocations],
  );

  const nonEnglishLangs = (liveConfig?.languages ?? []).filter((l) => l !== 'en');
  const localFontClass = localLang ? getLanguageMeta(localLang).fontFamilyClass : '';

  if (!isFirebaseEnabled) {
    return (
      <section className="space-y-4">
        <h1 className="text-xl font-bold text-text">QR Poster Sheet — {datasetId}</h1>
        <p className="text-sm text-text-muted">
          Connect Firebase or emulators to load published locations and generate printable QR codes.
        </p>
      </section>
    );
  }

  if (loading) {
    return <p className="text-sm text-text-muted">Loading QR sheet…</p>;
  }

  return (
    <section aria-labelledby="qr-sheet-title" className="space-y-6">
      <style>{`@media print { @page { size: A4; margin: 12mm; } }`}</style>

      {/* Screen-only controls */}
      <div className="space-y-4 print:hidden">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 id="qr-sheet-title" className="text-xl font-bold text-text">
              Printable A4 QR Sheet — {datasetId}
            </h1>
            <p className="text-sm text-text-muted">
              Generates Error Correction Q QR codes for <code>/c/{datasetId}/l/&lt;ID&gt;</code>.
            </p>
          </div>
          <button
            type="button"
            disabled={placeholderBlocked || selectedItems.length === 0}
            onClick={() => window.print()}
            className="rounded bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            Print / Save as PDF ({selectedItems.length})
          </button>
        </div>

        {placeholderBlocked && (
          <div
            role="alert"
            className="rounded border-2 border-red-600 bg-red-50 p-3 text-sm font-semibold text-red-900"
          >
            Do not print: the real domain is not set (<code>{qrBaseUrl || 'empty'}</code>). Update{' '}
            <Link to={`/admin/d/${datasetId}/settings`} className="underline">
              Settings &rarr; qrBaseUrl
            </Link>{' '}
            and Publish before printing QR posters.
          </div>
        )}

        {localOrDevWarn && (
          <div
            role="alert"
            className="rounded border-2 border-[var(--ochre)] bg-[var(--paper-soft)] p-3 text-sm font-semibold text-[var(--ochre-ink)]"
          >
            Warning: <code>qrBaseUrl</code> points to a localhost or non-HTTPS dev domain (
            <code>{qrBaseUrl}</code>). Set the final production domain in{' '}
            <Link to={`/admin/d/${datasetId}/settings`} className="underline">
              Settings &rarr; qrBaseUrl
            </Link>{' '}
            before printing physical stickers.
          </div>
        )}

        {publishedLocations.length === 0 && (
          <div className="rounded border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
            No published locations found yet. Publish drafts first, or enable the draft toggle below
            for test previews.
          </div>
        )}

        {includeDrafts && (
          <div className="rounded border border-amber-400 bg-amber-50 p-3 text-xs text-amber-950">
            <strong>Warning:</strong> Unpublished draft locations are included. Visitors scanning
            unpublished QRs will see an error until a Supervisor publishes them.
          </div>
        )}

        {loadError && (
          <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-900">
            {loadError}
          </div>
        )}

        <div className="rounded border border-border p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 font-medium text-text">
              <input
                type="checkbox"
                checked={includeDrafts}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setIncludeDrafts(checked);
                  if (!checked) {
                    const publishedIds = new Set(publishedLocations.map((l) => l.id));
                    setSelectedIds((prev) => {
                      const next = new Set<string>();
                      for (const id of prev) {
                        if (publishedIds.has(id)) next.add(id);
                      }
                      return next;
                    });
                  }
                }}
              />
              Include unpublished draft locations
            </label>

            <label className="flex items-center gap-2 font-medium text-text">
              QR size (4–6 cm):
              <select
                value={clampedCm}
                onChange={(e) => setQrSizeCm(clampQrSizeCm(Number(e.target.value)))}
                className="rounded border border-border bg-surface px-2 py-1"
              >
                <option value={4}>4.0 cm</option>
                <option value={4.5}>4.5 cm</option>
                <option value={5}>5.0 cm</option>
                <option value={5.5}>5.5 cm</option>
                <option value={6}>6.0 cm</option>
              </select>
            </label>

            {nonEnglishLangs.length > 0 && (
              <label className="flex items-center gap-2 font-medium text-text">
                Local language caption:
                <select
                  value={localLang}
                  onChange={(e) => setLocalLang(e.target.value as LanguageCode | '')}
                  className="rounded border border-border bg-surface px-2 py-1"
                >
                  <option value="">None (English only)</option>
                  {nonEnglishLangs.map((lang) => {
                    const meta = getLanguageMeta(lang);
                    return (
                      <option key={lang} value={lang}>
                        {meta.englishLabel} ({meta.nativeLabel})
                      </option>
                    );
                  })}
                </select>
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedIds(new Set(effectiveLocations.map((e) => e.location.id)))}
              className="rounded border border-border px-2.5 py-1 hover:bg-surface-muted"
            >
              Select All ({effectiveLocations.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="rounded border border-border px-2.5 py-1 hover:bg-surface-muted"
            >
              Select None
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  const catIds = effectiveLocations
                    .filter((e) => e.location.category === cat)
                    .map((e) => e.location.id);
                  setSelectedIds(new Set(catIds));
                }}
                className="rounded border border-border bg-surface-muted px-2 py-1 hover:bg-surface"
              >
                Only {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pt-1">
            {effectiveLocations.map(({ location, isPublished }) => {
              const checked = selectedIds.has(location.id);
              return (
                <label
                  key={location.id}
                  className="inline-flex items-center gap-1 rounded border border-border px-2 py-1"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setSelectedIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(location.id)) next.delete(location.id);
                        else next.add(location.id);
                        return next;
                      })
                    }
                  />
                  <span className="font-mono">{location.id}</span>
                  {!isPublished && <span className="text-amber-700">(draft)</span>}
                </label>
              );
            })}
          </div>

          <p className="text-text-muted">
            <strong>Reminder:</strong> Test each printed QR code on at least two phones before
            sticking posters on campus.
          </p>
        </div>
      </div>

      {/* Printable A4 Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 print:grid-cols-3 print:gap-4">
        {selectedItems.map(({ location, isPublished, url, dataUrl }) => (
          <div
            key={location.id}
            className="flex flex-col items-center justify-center rounded border border-border p-3 text-center break-inside-avoid"
          >
            {dataUrl && (
              <img
                src={dataUrl}
                alt={`QR code for ${location.id}`}
                style={{ width: `${clampedCm}cm`, height: `${clampedCm}cm` }}
                className="object-contain"
              />
            )}
            <div className="mt-2 text-sm font-bold text-text">{location.name.en}</div>
            {localLang && location.name[localLang] && (
              <div className={`text-sm font-semibold text-text ${localFontClass}`}>
                {location.name[localLang]}
              </div>
            )}
            <div className="mt-0.5 text-[11px] font-mono text-text-muted">
              {location.id}
              {!isPublished && ' (DRAFT)'}
            </div>
            <div className="sr-only">{url}</div>
          </div>
        ))}
      </div>

      {/* URL testing list */}
      {selectedItems.length > 0 && (
        <details className="rounded border border-border p-3 text-xs print:hidden">
          <summary className="cursor-pointer font-semibold text-text">
            Target URL list for manual verification ({selectedItems.length})
          </summary>
          <ul className="mt-2 space-y-0.5 font-mono text-text-muted">
            {selectedItems.map((item) => (
              <li key={item.location.id}>
                {item.location.id}: {item.url}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
