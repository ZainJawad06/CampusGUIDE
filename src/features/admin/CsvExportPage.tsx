import { strToU8, zipSync } from 'fflate';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  loadDatasetForCsvExport,
  type CsvExportSource,
} from '../../data/csvExportLoader';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '../../i18n/languages';
import {
  CSV_FILE_SPECS,
  CSV_FILE_TYPES,
  buildLanguageReviewCsv,
  serializeDatasetToCsvTexts,
  type CsvFileType,
  type SerializedCsvMap,
} from '../../lib/csv';
import { useAdminContext } from './AdminContext';

function triggerDownload(filename: string, content: string | Uint8Array, mimeType: string) {
  const copy =
    typeof content === 'string'
      ? content
      : new Uint8Array(content).buffer;
  const blob = new Blob([copy], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function CsvExportPage() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { isFirebaseEnabled } = useAdminContext();

  const [source, setSource] = useState<CsvExportSource>('drafts');
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<Set<CsvFileType>>(
    () => new Set(CSV_FILE_TYPES),
  );
  const [reviewLang, setReviewLang] = useState<Exclude<LanguageCode, 'en'>>('kn');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generated, setGenerated] = useState<{
    csvs: SerializedCsvMap;
    reviewCsv: string;
    counts: Record<string, number>;
    sourceLabel: string;
  } | null>(null);

  const toggleFile = (ft: CsvFileType) => {
    setSelectedFiles((prev) => {
      const next = new Set(prev);
      if (next.has(ft)) next.delete(ft);
      else next.add(ft);
      return next;
    });
  };

  const handleGenerate = async () => {
    if (!isFirebaseEnabled || !datasetId) return;
    setLoading(true);
    setError(null);
    try {
      const { config, data } = await loadDatasetForCsvExport(datasetId, source, {
        includeDeleted,
      });
      const csvs = serializeDatasetToCsvTexts(data, {
        timeZone: config.timezone || 'Asia/Kolkata',
        includeBom: true,
      });
      const reviewCsv = buildLanguageReviewCsv(data.locations, reviewLang);
      setGenerated({
        csvs,
        reviewCsv,
        counts: {
          locations: data.locations.length,
          journeys: data.journeys.length,
          situations: data.situations.length,
          ambiguity: data.ambiguity.length,
          notices: data.notices.length,
          emergency: data.emergency.length,
          overrides: data.overrides.length,
        },
        sourceLabel: source === 'drafts' ? 'Drafts' : 'Published (Live)',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export CSV files.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadZip = () => {
    if (!generated) return;
    const entries: Record<string, Uint8Array> = {};
    for (const ft of CSV_FILE_TYPES) {
      if (!selectedFiles.has(ft)) continue;
      entries[CSV_FILE_SPECS[ft].filename] = strToU8(generated.csvs[ft]);
    }
    const zipBytes = zipSync(entries);
    triggerDownload(`${datasetId}-${source}-csv.zip`, zipBytes, 'application/zip');
  };

  return (
    <section aria-labelledby="csv-export-title" className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 id="csv-export-title" className="text-xl font-bold text-text">
            CSV Export — {datasetId}
          </h1>
          <p className="text-sm text-text-muted">
            Export UTF-8 with BOM CSVs ready for Excel editing. Re-importing exported files
            without edits marks every row <strong>unchanged</strong>.
          </p>
        </div>
        <Link
          to={`/admin/d/${datasetId}/import`}
          className="rounded border border-border px-3 py-1.5 text-xs text-text hover:bg-surface-muted"
        >
          Go to CSV Import
        </Link>
      </div>

      {/* Excel Hazards Guide */}
      <div
        role="note"
        className="rounded border border-amber-400 bg-amber-50 p-3 text-xs text-amber-950 space-y-1"
      >
        <div className="font-semibold">Before opening in Microsoft Excel:</div>
        <ul className="list-disc pl-5 space-y-0.5">
          <li>
            <strong>UTF-8 &amp; Indic Scripts:</strong> Exported files include a UTF-8 BOM. When
            saving back from Excel, always choose <strong>Save As &gt; CSV UTF-8 (*.csv)</strong>.
          </li>
          <li>
            <strong>Phone Numbers:</strong> Format phone columns as <strong>Text</strong> so
            numbers like <code>+91 80 1234 5678</code> do not turn into scientific notation (
            <code>9.18E+11</code>).
          </li>
          <li>
            <strong>Dates &amp; Timings:</strong> Format date/time columns (<code>date</code>,{' '}
            <code>startAt</code>, <code>endAt</code>, <code>timings_*</code>, <code>hours</code>) as{' '}
            <strong>Text</strong> so dates stay strictly <code>YYYY-MM-DD</code> and ranges like{' '}
            <code>09:00-13:00</code> stay intact.
          </li>
        </ul>
      </div>

      <div className="rounded border border-border p-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="text-sm font-semibold text-text">1. Choose Source</div>
            <label className="flex items-center gap-2 text-sm text-text">
              <input
                type="radio"
                name="export-source"
                checked={source === 'drafts'}
                onChange={() => {
                  setSource('drafts');
                  setGenerated(null);
                }}
              />
              Drafts (latest edits)
            </label>
            <label className="flex items-center gap-2 text-sm text-text">
              <input
                type="radio"
                name="export-source"
                checked={source === 'published'}
                onChange={() => {
                  setSource('published');
                  setGenerated(null);
                }}
              />
              Published (live bundles)
            </label>
            {source === 'drafts' && (
              <label className="flex items-center gap-2 pt-1 text-xs text-text-muted">
                <input
                  type="checkbox"
                  checked={includeDeleted}
                  onChange={(e) => {
                    setIncludeDeleted(e.target.checked);
                    setGenerated(null);
                  }}
                />
                Include soft-deleted draft locations
              </label>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-text">2. Select CSV Files</span>
              <span className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedFiles(new Set(CSV_FILE_TYPES))}
                  className="text-primary hover:underline"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedFiles(new Set())}
                  className="text-text-muted hover:underline"
                >
                  Clear
                </button>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1 text-xs">
              {CSV_FILE_TYPES.map((ft) => (
                <label key={ft} className="flex items-center gap-1.5 text-text">
                  <input
                    type="checkbox"
                    checked={selectedFiles.has(ft)}
                    onChange={() => toggleFile(ft)}
                  />
                  {CSV_FILE_SPECS[ft].filename}
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={!isFirebaseEnabled || loading || selectedFiles.size === 0}
            className="rounded bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {loading ? 'Preparing CSVs…' : 'Prepare Export Files'}
          </button>
          {!isFirebaseEnabled && (
            <span className="text-xs text-text-muted">
              Connect Firebase or emulators to load dataset records for export.
            </span>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-900">
          {error}
        </div>
      )}

      {generated && (
        <div className="rounded border border-border p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-text">
                Ready ({generated.sourceLabel})
              </h2>
              <p className="text-xs text-text-muted">
                Locations: {generated.counts.locations} · Journeys: {generated.counts.journeys} ·
                Situations: {generated.counts.situations} · Ambiguity: {generated.counts.ambiguity}{' '}
                · Notices: {generated.counts.notices} · Emergency: {generated.counts.emergency} ·
                Overrides: {generated.counts.overrides}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={selectedFiles.size === 0}
              className="rounded bg-primary px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              Download Selected ({selectedFiles.size}) as .zip
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {CSV_FILE_TYPES.filter((ft) => selectedFiles.has(ft)).map((ft) => (
              <button
                key={ft}
                type="button"
                onClick={() =>
                  triggerDownload(
                    CSV_FILE_SPECS[ft].filename,
                    generated.csvs[ft],
                    'text/csv;charset=utf-8;',
                  )
                }
                className="rounded border border-border bg-surface-muted px-2.5 py-1 text-xs text-text hover:bg-surface"
              >
                Download {CSV_FILE_SPECS[ft].filename}
              </button>
            ))}
          </div>

          {/* Native-speaker review sheet export */}
          <div className="border-t border-border pt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-text">Native-Speaker Review Sheet:</span>
            <select
              value={reviewLang}
              onChange={(e) => {
                setReviewLang(e.target.value as Exclude<LanguageCode, 'en'>);
                setGenerated(null);
              }}
              className="rounded border border-border bg-surface px-2 py-1"
            >
              {SUPPORTED_LANGUAGES.filter((l) => l.code !== 'en').map((l) => (
                <option key={l.code} value={l.code}>
                  {l.englishLabel} ({l.nativeLabel})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                triggerDownload(
                  `${datasetId}-review-${reviewLang}.csv`,
                  generated.reviewCsv,
                  'text/csv;charset=utf-8;',
                )
              }
              className="rounded border border-border px-2.5 py-1 text-text hover:bg-surface-muted"
            >
              Download Review Sheet ({reviewLang})
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
