import type { DraftContentType } from '../../data/adminService';
import type { DraftRecordWrapper } from '../../data/firestoreAdminService';
import type { DatasetConfig } from '../../data/types';
import type { LanguageCode } from '../../i18n/languages';
import { type CsvFileType, detectCsvFileType } from './columns';
import {
  buildCollectionImportPreview,
  type CollectionImportPreview,
  type ExistingCollisionPolicy,
} from './importPlan';
import {
  type CsvIssue,
  mapAmbiguityAndOptionsCsv,
  mapEmergencyCsv,
  mapJourneysAndStepsCsv,
  mapLocationsCsv,
  mapNoticesCsv,
  mapOverridesCsv,
  mapSituationsCsv,
  validateCsvCrossReferences,
} from './mappers';
import { parseCsvText } from './parse';

export interface UploadedCsvFile {
  id: string;
  filename: string;
  sizeBytes: number;
  text: string;
  invalidUtf8: boolean;
  detectedType: CsvFileType | null;
  selectedType: CsvFileType | null;
  sizeError?: string;
}

export interface CsvImportSessionResult {
  previews: CollectionImportPreview[];
  /** Warnings from files/summary (e.g. missing translations, BOM warning). */
  warnings: CsvIssue[];
  /** Blocking messages preventing partial/full import (e.g. missing pair file for journeys/ambiguity). */
  pairingErrors: string[];
  /** Total row-level errors across all collections. */
  totalRowErrors: number;
  /** Total file-level blocking errors across all collections. */
  totalFileErrors: number;
}

export function detectUploadedCsvFile(
  id: string,
  filename: string,
  sizeBytes: number,
  text: string,
  invalidUtf8: boolean,
  sizeError?: string,
): UploadedCsvFile {
  if (sizeError) {
    return {
      id,
      filename,
      sizeBytes,
      text: '',
      invalidUtf8,
      detectedType: null,
      selectedType: null,
      sizeError,
    };
  }
  const parsed = parseCsvText(text, { filename, invalidUtf8 });
  const detectedType = detectCsvFileType(parsed.headers, filename);
  return {
    id,
    filename,
    sizeBytes,
    text,
    invalidUtf8,
    detectedType,
    selectedType: detectedType,
  };
}

export function buildCsvImportSession(
  files: readonly UploadedCsvFile[],
  config: Pick<DatasetConfig, 'languages' | 'timezone'>,
  existingDrafts: Partial<Record<DraftContentType, readonly DraftRecordWrapper[]>>,
  options: {
    policyByType?: Partial<Record<DraftContentType, ExistingCollisionPolicy>>;
    rowOverridesByType?: Partial<Record<DraftContentType, Record<string, ExistingCollisionPolicy>>>;
    defaultUpdatedAt?: string;
  } = {},
): CsvImportSessionResult {
  const enabledLanguages: readonly LanguageCode[] = config.languages;
  const timeZone = config.timezone || 'Asia/Kolkata';

  const byType = new Map<CsvFileType, UploadedCsvFile>();
  const duplicateFileErrors: string[] = [];
  const pairingErrors: string[] = [];

  for (const f of files) {
    if (f.sizeError) {
      pairingErrors.push(f.sizeError);
      continue;
    }
    if (!f.selectedType) {
      pairingErrors.push(
        `Could not detect CSV file type for "${f.filename}". Select a type manually.`,
      );
      continue;
    }
    if (byType.has(f.selectedType)) {
      duplicateFileErrors.push(
        `Multiple files assigned to "${f.selectedType}.csv". Keep one file per type.`,
      );
      continue;
    }
    byType.set(f.selectedType, f);
  }
  pairingErrors.push(...duplicateFileErrors);

  const importOpts = {
    enabledLanguages,
    timeZone,
    defaultUpdatedAt: options.defaultUpdatedAt,
  };

  const locFile = byType.get('locations');
  const locRes = locFile
    ? mapLocationsCsv(locFile.text, {
        ...importOpts,
        filename: locFile.filename,
        invalidUtf8: locFile.invalidUtf8,
      })
    : undefined;

  const jFile = byType.get('journeys');
  const jsFile = byType.get('journey_steps');
  if ((jFile && !jsFile) || (!jFile && jsFile)) {
    pairingErrors.push(
      'Both journeys.csv and journey_steps.csv must be uploaded together to import journeys.',
    );
  }
  const jRes =
    jFile && jsFile
      ? mapJourneysAndStepsCsv(jFile.text, jsFile.text, {
          ...importOpts,
          journeysFilename: jFile.filename,
          stepsFilename: jsFile.filename,
          journeysInvalidUtf8: jFile.invalidUtf8,
          stepsInvalidUtf8: jsFile.invalidUtf8,
        })
      : undefined;

  const sitFile = byType.get('situations');
  const sitRes = sitFile
    ? mapSituationsCsv(sitFile.text, {
        ...importOpts,
        filename: sitFile.filename,
        invalidUtf8: sitFile.invalidUtf8,
      })
    : undefined;

  const ambFile = byType.get('ambiguity');
  const aoFile = byType.get('ambiguity_options');
  if ((ambFile && !aoFile) || (!ambFile && aoFile)) {
    pairingErrors.push(
      'Both ambiguity.csv and ambiguity_options.csv must be uploaded together to import ambiguity groups.',
    );
  }
  const ambRes =
    ambFile && aoFile
      ? mapAmbiguityAndOptionsCsv(ambFile.text, aoFile.text, {
          ...importOpts,
          ambiguityFilename: ambFile.filename,
          optionsFilename: aoFile.filename,
          ambiguityInvalidUtf8: ambFile.invalidUtf8,
          optionsInvalidUtf8: aoFile.invalidUtf8,
        })
      : undefined;

  const notFile = byType.get('notices');
  const notRes = notFile
    ? mapNoticesCsv(notFile.text, {
        ...importOpts,
        filename: notFile.filename,
        invalidUtf8: notFile.invalidUtf8,
      })
    : undefined;

  const emgFile = byType.get('emergency');
  const emgRes = emgFile
    ? mapEmergencyCsv(emgFile.text, {
        ...importOpts,
        filename: emgFile.filename,
        invalidUtf8: emgFile.invalidUtf8,
      })
    : undefined;

  const ovFile = byType.get('overrides');
  const ovRes = ovFile
    ? mapOverridesCsv(ovFile.text, {
        ...importOpts,
        filename: ovFile.filename,
        invalidUtf8: ovFile.invalidUtf8,
      })
    : undefined;

  // Build union of valid location IDs (existing non-deleted drafts + uploaded non-deleted locations)
  const validLocationIds = new Set<string>();
  for (const d of existingDrafts.locations ?? []) {
    if (!d.deleted) validLocationIds.add(d.docId);
  }
  for (const l of locRes?.items ?? []) {
    if (l.deleted) {
      validLocationIds.delete(l.id);
    } else {
      validLocationIds.add(l.id);
    }
  }

  const refErrors = validateCsvCrossReferences(
    {
      locations: locRes?.items,
      journeys: jRes?.journeys,
      situations: sitRes?.items,
      ambiguity: ambRes?.ambiguity,
      notices: notRes?.items,
      overrides: ovRes?.items,
    },
    validLocationIds,
    {
      locations: locRes?.rowNumbers,
      journeySteps: jRes?.stepsFile.rowNumbers,
      situations: sitRes?.rowNumbers,
      ambiguityOptions: ambRes?.optionsFile.rowNumbers,
      notices: notRes?.rowNumbers,
      overrides: ovRes?.rowNumbers,
    },
  );

  // Remap journey_steps / ambiguity_options ref errors to parent row numbers so preview catches them
  const stepErrors = new Map<string, CsvIssue[]>();
  const optErrors = new Map<string, CsvIssue[]>();
  for (const err of refErrors) {
    if (err.fileType === 'journey_steps') {
      const m = jRes?.journeys.find((j) =>
        j.steps.some((s) => err.message.includes(`"${s.locationId}"`)),
      );
      if (m) {
        const list = stepErrors.get(m.role) ?? [];
        list.push(err);
        stepErrors.set(m.role, list);
      }
    } else if (err.fileType === 'ambiguity_options') {
      const m = ambRes?.ambiguity.find((a) =>
        a.options.some((o) => err.message.includes(`"${o.locationId}"`)),
      );
      if (m) {
        const list = optErrors.get(m.id) ?? [];
        list.push(err);
        optErrors.set(m.id, list);
      }
    }
  }

  const previews: CollectionImportPreview[] = [];
  const allWarnings: CsvIssue[] = [];

  if (locRes) {
    const locRefs = refErrors.filter((e) => e.fileType === 'locations');
    previews.push(
      buildCollectionImportPreview(
        'locations',
        locRes.items as unknown as Record<string, unknown>[],
        [...locRes.issues, ...locRefs],
        locRes.fileErrors,
        existingDrafts.locations ?? [],
        {
          defaultPolicy: options.policyByType?.locations ?? 'skip',
          rowOverrides: options.rowOverridesByType?.locations,
          rowNumberByKey: locRes.rowNumbers,
          failedRows: locRes.parsedRows
            .filter((r) => r.item === null)
            .map((r) => ({
              rowNumber: r.rowNumber,
              key: r.key,
              errors: r.errors,
              warnings: r.warnings,
            })),
        },
      ),
    );
    allWarnings.push(...locRes.issues.filter((i) => i.severity === 'warning'));
  }

  if (jRes) {
    const jFileErrors = [...jRes.journeysFile.fileErrors, ...jRes.stepsFile.fileErrors];
    const rowNumByKey = new Map<string, number>();
    const jIssuesWithStepRefs: CsvIssue[] = [];
    for (const j of jRes.journeys) {
      const rn = jRes.journeysFile.rowNumbers.get(j.role) ?? rowNumByKey.size + 2;
      rowNumByKey.set(j.role, rn);
      for (const se of stepErrors.get(j.role) ?? []) {
        jIssuesWithStepRefs.push({ ...se, rowNumber: rn });
      }
    }
    const failedJourneyRows = jRes.journeysFile.parsedRows
      .filter((r) => r.item === null)
      .map((r) => ({
        rowNumber: r.rowNumber,
        key: r.key,
        errors: r.errors,
        warnings: r.warnings,
      }));
    // Also surface failed step rows that prevented joining
    const failedStepRows = jRes.stepsFile.parsedRows
      .filter((r) => r.item === null || r.errors.length > 0)
      .map((r) => ({
        rowNumber: r.rowNumber,
        key: r.key,
        errors: r.errors,
        warnings: r.warnings,
      }));
    const journeyJoinErrors = jRes.issues.filter(
      (i) =>
        i.severity === 'error' && !jRes.journeysFile.parsedRows.some((r) => r.errors.includes(i)),
    );

    previews.push(
      buildCollectionImportPreview(
        'journeys',
        jRes.journeys as unknown as Record<string, unknown>[],
        [...jRes.issues, ...jIssuesWithStepRefs],
        jFileErrors,
        existingDrafts.journeys ?? [],
        {
          defaultPolicy: options.policyByType?.journeys ?? 'skip',
          rowOverrides: options.rowOverridesByType?.journeys,
          rowNumberByKey: rowNumByKey,
          failedRows: [
            ...failedJourneyRows,
            ...failedStepRows,
            ...journeyJoinErrors
              .filter((e) => !failedStepRows.some((s) => s.errors.includes(e)))
              .map((e, i) => ({
                rowNumber: e.rowNumber ?? 2 + i,
                key: 'journey_steps',
                errors: [e],
                warnings: [],
              })),
          ],
        },
      ),
    );
    allWarnings.push(...jRes.issues.filter((i) => i.severity === 'warning'));
  }

  if (sitRes) {
    const sitRefs = refErrors.filter((e) => e.fileType === 'situations');
    previews.push(
      buildCollectionImportPreview(
        'situations',
        sitRes.items as unknown as Record<string, unknown>[],
        [...sitRes.issues, ...sitRefs],
        sitRes.fileErrors,
        existingDrafts.situations ?? [],
        {
          defaultPolicy: options.policyByType?.situations ?? 'skip',
          rowOverrides: options.rowOverridesByType?.situations,
          rowNumberByKey: sitRes.rowNumbers,
          failedRows: sitRes.parsedRows
            .filter((r) => r.item === null)
            .map((r) => ({
              rowNumber: r.rowNumber,
              key: r.key,
              errors: r.errors,
              warnings: r.warnings,
            })),
        },
      ),
    );
    allWarnings.push(...sitRes.issues.filter((i) => i.severity === 'warning'));
  }

  if (ambRes) {
    const aFileErrors = [...ambRes.ambiguityFile.fileErrors, ...ambRes.optionsFile.fileErrors];
    const rowNumByKey = new Map<string, number>();
    const aIssuesWithOptRefs: CsvIssue[] = [];
    for (const a of ambRes.ambiguity) {
      const rn = ambRes.ambiguityFile.rowNumbers.get(a.id) ?? rowNumByKey.size + 2;
      rowNumByKey.set(a.id, rn);
      for (const oe of optErrors.get(a.id) ?? []) {
        aIssuesWithOptRefs.push({ ...oe, rowNumber: rn });
      }
    }
    const failedAmbRows = ambRes.ambiguityFile.parsedRows
      .filter((r) => r.item === null)
      .map((r) => ({
        rowNumber: r.rowNumber,
        key: r.key,
        errors: r.errors,
        warnings: r.warnings,
      }));
    const failedOptRows = ambRes.optionsFile.parsedRows
      .filter((r) => r.item === null || r.errors.length > 0)
      .map((r) => ({
        rowNumber: r.rowNumber,
        key: r.key,
        errors: r.errors,
        warnings: r.warnings,
      }));
    const ambJoinErrors = ambRes.issues.filter(
      (i) =>
        i.severity === 'error' &&
        !ambRes.ambiguityFile.parsedRows.some((r) => r.errors.includes(i)) &&
        !ambRes.optionsFile.parsedRows.some((r) => r.errors.includes(i)),
    );

    previews.push(
      buildCollectionImportPreview(
        'ambiguity',
        ambRes.ambiguity as unknown as Record<string, unknown>[],
        [...ambRes.issues, ...aIssuesWithOptRefs],
        aFileErrors,
        existingDrafts.ambiguity ?? [],
        {
          defaultPolicy: options.policyByType?.ambiguity ?? 'skip',
          rowOverrides: options.rowOverridesByType?.ambiguity,
          rowNumberByKey: rowNumByKey,
          failedRows: [
            ...failedAmbRows,
            ...failedOptRows,
            ...ambJoinErrors.map((e, i) => ({
              rowNumber: e.rowNumber ?? 2 + i,
              key: 'ambiguity_options',
              errors: [e],
              warnings: [],
            })),
          ],
        },
      ),
    );
    allWarnings.push(...ambRes.issues.filter((i) => i.severity === 'warning'));
  }

  if (notRes) {
    const notRefs = refErrors.filter((e) => e.fileType === 'notices');
    previews.push(
      buildCollectionImportPreview(
        'notices',
        notRes.items as unknown as Record<string, unknown>[],
        [...notRes.issues, ...notRefs],
        notRes.fileErrors,
        existingDrafts.notices ?? [],
        {
          defaultPolicy: options.policyByType?.notices ?? 'skip',
          rowOverrides: options.rowOverridesByType?.notices,
          rowNumberByKey: notRes.rowNumbers,
          failedRows: notRes.parsedRows
            .filter((r) => r.item === null)
            .map((r) => ({
              rowNumber: r.rowNumber,
              key: r.key,
              errors: r.errors,
              warnings: r.warnings,
            })),
        },
      ),
    );
    allWarnings.push(...notRes.issues.filter((i) => i.severity === 'warning'));
  }

  if (emgRes) {
    previews.push(
      buildCollectionImportPreview(
        'emergency',
        emgRes.items as unknown as Record<string, unknown>[],
        emgRes.issues,
        emgRes.fileErrors,
        existingDrafts.emergency ?? [],
        {
          defaultPolicy: options.policyByType?.emergency ?? 'skip',
          rowOverrides: options.rowOverridesByType?.emergency,
          rowNumberByKey: emgRes.rowNumbers,
          failedRows: emgRes.parsedRows
            .filter((r) => r.item === null)
            .map((r) => ({
              rowNumber: r.rowNumber,
              key: r.key,
              errors: r.errors,
              warnings: r.warnings,
            })),
        },
      ),
    );
    allWarnings.push(...emgRes.issues.filter((i) => i.severity === 'warning'));
  }

  if (ovRes) {
    const ovRefs = refErrors.filter((e) => e.fileType === 'overrides');
    previews.push(
      buildCollectionImportPreview(
        'overrides',
        ovRes.items as unknown as Record<string, unknown>[],
        [...ovRes.issues, ...ovRefs],
        ovRes.fileErrors,
        existingDrafts.overrides ?? [],
        {
          defaultPolicy: options.policyByType?.overrides ?? 'skip',
          rowOverrides: options.rowOverridesByType?.overrides,
          rowNumberByKey: ovRes.rowNumbers,
          failedRows: ovRes.parsedRows
            .filter((r) => r.item === null)
            .map((r) => ({
              rowNumber: r.rowNumber,
              key: r.key,
              errors: r.errors,
              warnings: r.warnings,
            })),
        },
      ),
    );
    allWarnings.push(...ovRes.issues.filter((i) => i.severity === 'warning'));
  }

  const totalRowErrors = previews.reduce((sum, p) => sum + p.counts.error, 0);
  const totalFileErrors = previews.reduce((sum, p) => sum + p.fileErrors.length, 0);

  return {
    previews,
    warnings: allWarnings,
    pairingErrors,
    totalRowErrors,
    totalFileErrors,
  };
}
