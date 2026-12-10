import type { DraftContentType } from '../../data/adminService';
import type { DraftRecordWrapper } from '../../data/firestoreAdminService';
import { getDraftItemId } from '../publish';
import type { CsvIssue } from './mappers';

export type ImportRowStatus = 'new' | 'update' | 'unchanged' | 'error';
export type ExistingCollisionPolicy = 'skip' | 'update';

export interface PlannedImportRow {
  rowNumber: number;
  key: string;
  status: ImportRowStatus;
  /** Default / selected action for colliding 'update' rows. */
  action: 'insert' | 'update' | 'skip';
  item: Record<string, unknown> | null;
  errors: CsvIssue[];
  warnings: CsvIssue[];
}

export interface CollectionImportPreview {
  type: DraftContentType;
  fileErrors: string[];
  rows: PlannedImportRow[];
  counts: Record<ImportRowStatus, number>;
  defaultPolicy: ExistingCollisionPolicy;
}

function stableNormalize(val: unknown): unknown {
  if (Array.isArray(val)) {
    return val.map((item) => stableNormalize(item));
  }
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    const keys = Object.keys(val as Record<string, unknown>).sort();
    for (const key of keys) {
      const entry = (val as Record<string, unknown>)[key];
      if (entry === undefined || entry === '') continue;
      out[key] = stableNormalize(entry);
    }
    return out;
  }
  return val;
}

/**
 * Compares an incoming CSV-mapped record with an existing draft record,
 * ignoring volatile audit fields (`updatedAt`, `updatedBy`, `verifiedAt`, `verifiedBy`)
 * and normalizing `deleted: false` vs omitted.
 */
export function areDraftRecordsEqual(
  type: DraftContentType,
  incoming: Record<string, unknown>,
  existing: Record<string, unknown>,
): boolean {
  const stripVolatile = (rec: Record<string, unknown>) => {
    const clone: Record<string, unknown> = { ...rec };
    delete clone.updatedAt;
    delete clone.updatedBy;
    delete clone.verifiedAt;
    delete clone.verifiedBy;
    if (clone.deleted === false) {
      delete clone.deleted;
    }
    if (type === 'locations' && clone.reviewedBy && typeof clone.reviewedBy === 'object') {
      if (Object.keys(clone.reviewedBy as Record<string, unknown>).length === 0) {
        delete clone.reviewedBy;
      }
    }
    return stableNormalize(clone);
  };

  return JSON.stringify(stripVolatile(incoming)) === JSON.stringify(stripVolatile(existing));
}

export function buildCollectionImportPreview(
  type: DraftContentType,
  incomingItems: readonly Record<string, unknown>[],
  rowIssues: readonly CsvIssue[],
  fileErrors: readonly string[],
  existingDrafts: readonly DraftRecordWrapper[],
  options: {
    defaultPolicy?: ExistingCollisionPolicy;
    rowOverrides?: Record<string, ExistingCollisionPolicy>;
    rowNumberByKey?: Map<string, number>;
    failedRows?: Array<{
      rowNumber: number;
      key: string;
      errors: CsvIssue[];
      warnings: CsvIssue[];
    }>;
  } = {},
): CollectionImportPreview {
  const defaultPolicy: ExistingCollisionPolicy = options.defaultPolicy ?? 'skip';
  const existingMap = new Map<string, DraftRecordWrapper>();
  for (const d of existingDrafts) {
    existingMap.set(d.docId, d);
  }

  const issuesByKey = new Map<string, CsvIssue[]>();
  for (const issue of rowIssues) {
    if (issue.rowNumber !== undefined) {
      const k = `#${issue.rowNumber}`;
      const list = issuesByKey.get(k) ?? [];
      list.push(issue);
      issuesByKey.set(k, list);
    }
  }

  const rows: PlannedImportRow[] = [];
  const counts: Record<ImportRowStatus, number> = {
    new: 0,
    update: 0,
    unchanged: 0,
    error: 0,
  };

  incomingItems.forEach((item, idx) => {
    const key = getDraftItemId(type, item) || `row-${idx + 2}`;
    const rowNumber = options.rowNumberByKey?.get(key) ?? idx + 2;
    const rnIssues = issuesByKey.get(`#${rowNumber}`) ?? [];
    const errors = rnIssues.filter((i) => i.severity === 'error');
    const warnings = rnIssues.filter((i) => i.severity === 'warning');

    if (errors.length > 0) {
      counts.error += 1;
      rows.push({
        rowNumber,
        key,
        status: 'error',
        action: 'skip',
        item: null,
        errors,
        warnings,
      });
      return;
    }

    const existing = existingMap.get(key);
    if (!existing) {
      counts.new += 1;
      rows.push({
        rowNumber,
        key,
        status: 'new',
        action: 'insert',
        item,
        errors: [],
        warnings,
      });
      return;
    }

    if (areDraftRecordsEqual(type, item, existing.data)) {
      counts.unchanged += 1;
      rows.push({
        rowNumber,
        key,
        status: 'unchanged',
        action: 'skip',
        item,
        errors: [],
        warnings,
      });
      return;
    }

    counts.update += 1;
    const override = options.rowOverrides?.[key] ?? defaultPolicy;
    rows.push({
      rowNumber,
      key,
      status: 'update',
      action: override === 'update' ? 'update' : 'skip',
      item,
      errors: [],
      warnings,
    });
  });

  // Append rows that failed before forming an item
  for (const failed of options.failedRows ?? []) {
    if (rows.some((r) => r.rowNumber === failed.rowNumber)) continue;
    counts.error += 1;
    rows.push({
      rowNumber: failed.rowNumber,
      key: failed.key || `row-${failed.rowNumber}`,
      status: 'error',
      action: 'skip',
      item: null,
      errors: failed.errors,
      warnings: failed.warnings,
    });
  }

  rows.sort((a, b) => a.rowNumber - b.rowNumber);

  return {
    type,
    fileErrors: [...fileErrors],
    rows,
    counts,
    defaultPolicy,
  };
}
