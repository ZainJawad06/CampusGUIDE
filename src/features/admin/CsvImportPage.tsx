import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { type DraftContentType } from '../../data/adminService';
import { BUNDLE_TYPES } from '../../lib/publish';
import { commitCsvImportPreviews, type CsvImportCommitResult } from '../../data/csvImportWriter';
import {
  createFirestoreAdminService,
  type DraftRecordWrapper,
} from '../../data/firestoreAdminService';
import type { DatasetConfig } from '../../data/types';
import {
  buildCsvImportSession,
  CSV_FILE_SPECS,
  CSV_FILE_TYPES,
  decodeCsvBytes,
  detectUploadedCsvFile,
  validateCsvFileSize,
  type CsvFileType,
  type ExistingCollisionPolicy,
  type UploadedCsvFile,
} from '../../lib/csv';
import { useAdminContext } from './AdminContext';

export function CsvImportPage() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { user, isFirebaseEnabled } = useAdminContext();

  const [config, setConfig] = useState<DatasetConfig | null>(null);
  const [existingDrafts, setExistingDrafts] = useState<
    Partial<Record<DraftContentType, DraftRecordWrapper[]>>
  >({});
  const [loadingDrafts, setLoadingDrafts] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [uploadedFiles, setUploadedFiles] = useState<UploadedCsvFile[]>([]);
  const [policyByType, setPolicyByType] = useState<
    Partial<Record<DraftContentType, ExistingCollisionPolicy>>
  >({});
  const [rowOverridesByType, setRowOverridesByType] = useState<
    Partial<Record<DraftContentType, Record<string, ExistingCollisionPolicy>>>
  >({});
  const [errorsOnly, setErrorsOnly] = useState(false);
  const [confirmExcludeInvalid, setConfirmExcludeInvalid] = useState(false);

  const [committing, setCommitting] = useState(false);
  const [commitError, setCommitError] = useState<string | null>(null);
  const [commitResult, setCommitResult] = useState<CsvImportCommitResult | null>(null);

  const loadBaseline = useCallback(async () => {
    if (!isFirebaseEnabled || !datasetId) return;
    setLoadingDrafts(true);
    setLoadError(null);
    try {
      const svc = createFirestoreAdminService();
      const [cfgRes, ...draftLists] = await Promise.all([
        svc.getDraftConfig(datasetId),
        ...BUNDLE_TYPES.map((t) => svc.listDraftDocs(datasetId, t)),
      ]);
      if (cfgRes) {
        setConfig(cfgRes.config);
      }
      const mapped: Partial<Record<DraftContentType, DraftRecordWrapper[]>> = {};
      BUNDLE_TYPES.forEach((t, idx) => {
        mapped[t] = draftLists[idx] ?? [];
      });
      setExistingDrafts(mapped);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load existing drafts.');
    } finally {
      setLoadingDrafts(false);
    }
  }, [datasetId, isFirebaseEnabled]);

  useEffect(() => {
    if (!isFirebaseEnabled || !datasetId) return;
    let active = true;
    const svc = createFirestoreAdminService();
    Promise.all([
      svc.getDraftConfig(datasetId),
      ...BUNDLE_TYPES.map((t) => svc.listDraftDocs(datasetId, t)),
    ])
      .then(([cfgRes, ...draftLists]) => {
        if (!active) return;
        if (cfgRes) setConfig(cfgRes.config);
        const mapped: Partial<Record<DraftContentType, DraftRecordWrapper[]>> = {};
        BUNDLE_TYPES.forEach((t, idx) => {
          mapped[t] = draftLists[idx] ?? [];
        });
        setExistingDrafts(mapped);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load existing drafts.');
      });
    return () => {
      active = false;
    };
  }, [datasetId, isFirebaseEnabled]);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setCommitResult(null);
    setCommitError(null);
    setConfirmExcludeInvalid(false);

    const parsedNew: UploadedCsvFile[] = [];
    for (let i = 0; i < fileList.length; i += 1) {
      const file = fileList[i]!;
      const id = `${file.name}-${Date.now()}-${i}`;
      const sizeError = validateCsvFileSize(file.size, file.name);
      if (sizeError) {
        parsedNew.push(detectUploadedCsvFile(id, file.name, file.size, '', false, sizeError));
        continue;
      }
      const buffer = await file.arrayBuffer();
      const decoded = decodeCsvBytes(new Uint8Array(buffer));
      parsedNew.push(
        detectUploadedCsvFile(id, file.name, file.size, decoded.text, decoded.invalidUtf8),
      );
    }

    setUploadedFiles((prev) => {
      const byName = new Map(prev.map((f) => [f.filename, f]));
      for (const next of parsedNew) {
        byName.set(next.filename, next);
      }
      return [...byName.values()];
    });
  };

  const session = useMemo(() => {
    const effectiveConfig = config ?? {
      languages: ['en', 'kn', 'hi', 'ta', 'te'] as const,
      timezone: 'Asia/Kolkata',
    };
    return buildCsvImportSession(uploadedFiles, effectiveConfig, existingDrafts, {
      policyByType,
      rowOverridesByType,
    });
  }, [config, uploadedFiles, existingDrafts, policyByType, rowOverridesByType]);

  const totalActionableRows = useMemo(
    () =>
      session.previews
        .filter((p) => p.fileErrors.length === 0)
        .reduce(
          (sum, p) =>
            sum + p.rows.filter((r) => r.action === 'insert' || r.action === 'update').length,
          0,
        ),
    [session.previews],
  );

  const hasInvalidRows = session.totalRowErrors > 0;
  const canCommit =
    isFirebaseEnabled &&
    Boolean(user?.uid) &&
    session.previews.length > 0 &&
    session.pairingErrors.length === 0 &&
    totalActionableRows > 0 &&
    (!hasInvalidRows || confirmExcludeInvalid) &&
    !committing;

  const handleCommit = async () => {
    if (!canCommit || !user?.uid) return;
    setCommitting(true);
    setCommitError(null);
    try {
      const res = await commitCsvImportPreviews(datasetId, session.previews, user.uid);
      setCommitResult(res);
      await loadBaseline();
    } catch (err) {
      setCommitError(err instanceof Error ? err.message : 'Failed to commit CSV import.');
    } finally {
      setCommitting(false);
    }
  };

  return (
    <section aria-labelledby="csv-import-title" className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 id="csv-import-title" className="text-xl font-bold text-text">
            CSV Import — {datasetId}
          </h1>
          <p className="text-sm text-text-muted">
            Import spreadsheet data into <strong>Drafts only</strong>. Live data changes only when a
            Supervisor clicks Publish.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <Link
            to={`/admin/d/${datasetId}/export`}
            className="rounded border border-border px-3 py-1.5 text-text hover:bg-surface-muted"
          >
            Go to Export
          </Link>
          <button
            type="button"
            onClick={() => void loadBaseline()}
            disabled={loadingDrafts}
            className="rounded border border-border px-3 py-1.5 text-text hover:bg-surface-muted disabled:opacity-50"
          >
            {loadingDrafts ? 'Loading drafts…' : 'Refresh drafts'}
          </button>
        </div>
      </div>

      {/* Permanent Excel UTF-8 Warning */}
      <div
        role="note"
        className="rounded border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950"
      >
        <strong>Important Excel notice:</strong> Save your Excel file as <strong>CSV UTF-8</strong>,
        or Kannada, Hindi, Tamil and Telugu text will turn into garbage. Limits: 5 MB and 5,000 rows
        per file.
      </div>

      {loadError && (
        <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-900">
          {loadError}
        </div>
      )}

      {/* Downloadable Templates */}
      <div className="rounded border border-border p-4 space-y-2">
        <h2 className="text-sm font-semibold text-text">Download Blank CSV Templates</h2>
        <div className="flex flex-wrap gap-2 text-xs">
          {CSV_FILE_TYPES.map((ft) => {
            const spec = CSV_FILE_SPECS[ft];
            return (
              <a
                key={ft}
                href={`/data/templates/${spec.templateFilename}`}
                download={spec.templateFilename}
                className="rounded border border-border bg-surface-muted px-2.5 py-1 text-text hover:underline"
              >
                {spec.templateFilename}
              </a>
            );
          })}
        </div>
      </div>

      {/* Step 1: File upload & type mapping */}
      <div className="rounded border border-border p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="csv-upload-input" className="text-sm font-semibold text-text">
            1. Upload one or more CSV files
          </label>
          {uploadedFiles.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setUploadedFiles([]);
                setCommitResult(null);
                setConfirmExcludeInvalid(false);
              }}
              className="text-xs text-text-muted hover:underline"
            >
              Clear uploaded files
            </button>
          )}
        </div>
        <input
          id="csv-upload-input"
          type="file"
          multiple
          accept=".csv,text/csv"
          onChange={(e) => {
            void handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
          className="block w-full text-sm text-text"
        />

        {uploadedFiles.length > 0 && (
          <ul className="divide-y divide-border rounded border border-border text-xs">
            {uploadedFiles.map((file) => (
              <li key={file.id} className="flex flex-wrap items-center justify-between gap-2 p-2">
                <div>
                  <span className="font-semibold text-text">{file.filename}</span>{' '}
                  <span className="text-text-muted">({(file.sizeBytes / 1024).toFixed(1)} KB)</span>
                  {file.sizeError && (
                    <span className="ml-2 text-red-700 font-medium">{file.sizeError}</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-text-muted">
                    Type:{' '}
                    <select
                      value={file.selectedType ?? ''}
                      onChange={(e) => {
                        const val = (e.target.value || null) as CsvFileType | null;
                        setConfirmExcludeInvalid(false);
                        setUploadedFiles((prev) =>
                          prev.map((item) =>
                            item.id === file.id ? { ...item, selectedType: val } : item,
                          ),
                        );
                      }}
                      className="ml-1 rounded border border-border bg-surface px-2 py-1 text-text"
                    >
                      <option value="">-- Select type --</option>
                      {CSV_FILE_TYPES.map((ft) => (
                        <option key={ft} value={ft}>
                          {CSV_FILE_SPECS[ft].filename}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmExcludeInvalid(false);
                      setUploadedFiles((prev) => prev.filter((item) => item.id !== file.id));
                    }}
                    className="rounded border border-border px-2 py-1 text-red-700 hover:bg-red-50"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Pairing / File errors */}
      {session.pairingErrors.length > 0 && (
        <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-900 space-y-1">
          {session.pairingErrors.map((err, i) => (
            <div key={i}>{err}</div>
          ))}
        </div>
      )}

      {/* Non-blocking warnings */}
      {session.warnings.length > 0 && (
        <details className="rounded border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
          <summary className="cursor-pointer font-semibold">
            {session.warnings.length} non-blocking warning(s) detected
          </summary>
          <ul className="mt-2 list-disc pl-5 space-y-0.5 max-h-48 overflow-y-auto">
            {session.warnings.slice(0, 100).map((w, idx) => (
              <li key={idx}>
                <strong>{w.fileType}.csv</strong>: {w.message}
              </li>
            ))}
          </ul>
        </details>
      )}

      {/* Step 2: Preview Tables */}
      {session.previews.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-text">2. Preview &amp; Conflict Policy</h2>
            <label className="flex items-center gap-2 text-xs text-text">
              <input
                type="checkbox"
                checked={errorsOnly}
                onChange={(e) => setErrorsOnly(e.target.checked)}
              />
              Show errors only
            </label>
          </div>

          {session.previews.map((preview) => {
            const visibleRows = errorsOnly
              ? preview.rows.filter((r) => r.status === 'error')
              : preview.rows;
            return (
              <div key={preview.type} className="rounded border border-border p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-text uppercase">{preview.type}</h3>
                    <p className="text-xs text-text-muted">
                      {preview.counts.new} new · {preview.counts.update} update ·{' '}
                      {preview.counts.unchanged} unchanged · {preview.counts.error} error
                    </p>
                  </div>

                  <label className="text-xs text-text">
                    Existing IDs policy:{' '}
                    <select
                      value={preview.defaultPolicy}
                      onChange={(e) => {
                        const pol = e.target.value as ExistingCollisionPolicy;
                        setConfirmExcludeInvalid(false);
                        setPolicyByType((prev) => ({ ...prev, [preview.type]: pol }));
                      }}
                      className="ml-1 rounded border border-border bg-surface px-2 py-1"
                    >
                      <option value="skip">Skip existing</option>
                      <option value="update">Update existing</option>
                    </select>
                  </label>
                </div>

                {preview.fileErrors.length > 0 && (
                  <div className="rounded border border-red-300 bg-red-50 p-2 text-xs text-red-900 space-y-1">
                    <strong>File blocked:</strong>
                    {preview.fileErrors.map((err, i) => (
                      <div key={i}>{err}</div>
                    ))}
                  </div>
                )}

                {visibleRows.length > 0 && (
                  <div className="overflow-x-auto max-h-72 overflow-y-auto border border-border rounded">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-surface-muted text-text-muted sticky top-0">
                        <tr>
                          <th className="p-2">Row</th>
                          <th className="p-2">ID / Key</th>
                          <th className="p-2">Status</th>
                          <th className="p-2">Action</th>
                          <th className="p-2">Errors / Warnings</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {visibleRows.map((row) => (
                          <tr key={`${row.rowNumber}-${row.key}`}>
                            <td className="p-2 font-mono">{row.rowNumber}</td>
                            <td className="p-2 font-mono">{row.key || '—'}</td>
                            <td className="p-2">
                              <span
                                className={
                                  row.status === 'error'
                                    ? 'font-semibold text-red-700'
                                    : row.status === 'new'
                                      ? 'font-semibold text-green-700'
                                      : row.status === 'update'
                                        ? 'font-semibold text-amber-700'
                                        : 'text-text-muted'
                                }
                              >
                                {row.status}
                              </span>
                            </td>
                            <td className="p-2">
                              {row.status === 'update' ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextPol: ExistingCollisionPolicy =
                                      row.action === 'update' ? 'skip' : 'update';
                                    setRowOverridesByType((prev) => ({
                                      ...prev,
                                      [preview.type]: {
                                        ...(prev[preview.type] ?? {}),
                                        [row.key]: nextPol,
                                      },
                                    }));
                                  }}
                                  className="rounded border border-border px-2 py-0.5 text-xs hover:bg-surface-muted"
                                >
                                  {row.action === 'update'
                                    ? 'Update (switch to Skip)'
                                    : 'Skip (switch to Update)'}
                                </button>
                              ) : (
                                <span className="text-text-muted">{row.action}</span>
                              )}
                            </td>
                            <td className="p-2 space-y-0.5">
                              {row.errors.slice(0, 3).map((e, i) => (
                                <div key={i} className="text-red-700">
                                  {e.message}
                                </div>
                              ))}
                              {row.errors.length > 3 && (
                                <div className="text-red-700 font-semibold">
                                  +{row.errors.length - 3} more error(s)
                                </div>
                              )}
                              {row.warnings.slice(0, 2).map((w, i) => (
                                <div key={i} className="text-amber-700">
                                  {w.message}
                                </div>
                              ))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Step 3: Confirm & Commit to Drafts */}
      {session.previews.length > 0 && (
        <div className="rounded border border-border p-4 space-y-3">
          {hasInvalidRows && (
            <label className="flex items-start gap-2 text-sm text-red-900">
              <input
                type="checkbox"
                checked={confirmExcludeInvalid}
                onChange={(e) => setConfirmExcludeInvalid(e.target.checked)}
                className="mt-1"
              />
              <span>
                <strong>{session.totalRowErrors} invalid row(s)</strong> will be excluded. Check to
                confirm importing only the valid rows into drafts.
              </span>
            </label>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleCommit()}
              disabled={!canCommit}
              className="rounded bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {committing
                ? 'Writing to Drafts…'
                : `Import ${totalActionableRows} Record(s) to Drafts`}
            </button>
            {!isFirebaseEnabled && (
              <span className="text-xs text-text-muted">
                Firebase is disabled (dev fake auth mode); connect emulators or Firebase to write
                drafts.
              </span>
            )}
          </div>

          {commitError && (
            <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-900">
              {commitError}
            </div>
          )}

          {commitResult && (
            <div className="rounded border border-green-300 bg-green-50 p-3 text-sm text-green-950 space-y-1">
              <div className="font-semibold">
                Import saved to Drafts: {commitResult.created} created, {commitResult.updated}{' '}
                updated, {commitResult.skipped} skipped, {commitResult.failed} excluded/failed.
              </div>
              <p className="text-xs">
                Live data is unchanged until a Supervisor reviews and clicks{' '}
                <Link to={`/admin/d/${datasetId}/publish`} className="underline font-semibold">
                  Publish
                </Link>
                .
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
