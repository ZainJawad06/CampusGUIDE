import { doc, writeBatch, type Firestore } from 'firebase/firestore';
import type { CollectionImportPreview } from '../lib/csv/importPlan';
import { getFirebaseDb } from '../lib/firebase/client';
import { encodeFirestoreDoc } from '../lib/firebase/firestoreCodec';
import { getDraftItemId } from '../lib/publish';
import type { DraftContentType } from './adminService';

export const IMPORT_BATCH_LIMIT = 400;

export interface CsvImportCommitResult {
  created: number;
  updated: number;
  skipped: number;
  failed: number;
  byType: Partial<
    Record<DraftContentType, { created: number; updated: number; skipped: number; failed: number }>
  >;
}

/**
 * Writes approved CSV import preview rows strictly to `draft_*` collections in chunks
 * of at most 400 writes per batch. Never touches `live_bundles` or `config/app`.
 */
export async function commitCsvImportPreviews(
  datasetId: string,
  previews: readonly CollectionImportPreview[],
  actorUid: string,
  injectedDb?: Firestore,
): Promise<CsvImportCommitResult> {
  const db = injectedDb ?? getFirebaseDb();
  const nowIso = new Date().toISOString();

  const writes: Array<{
    type: DraftContentType;
    docId: string;
    payload: Record<string, unknown>;
    kind: 'created' | 'updated';
  }> = [];

  const result: CsvImportCommitResult = {
    created: 0,
    updated: 0,
    skipped: 0,
    failed: 0,
    byType: {},
  };

  for (const preview of previews) {
    const stats = { created: 0, updated: 0, skipped: 0, failed: 0 };
    if (preview.fileErrors.length > 0) {
      stats.failed += preview.rows.length || 1;
      result.failed += preview.rows.length || 1;
      result.byType[preview.type] = stats;
      continue;
    }

    for (const row of preview.rows) {
      if (row.status === 'error' || !row.item) {
        stats.failed += 1;
        result.failed += 1;
        continue;
      }
      if (row.action === 'skip') {
        stats.skipped += 1;
        result.skipped += 1;
        continue;
      }

      const docId = getDraftItemId(preview.type, row.item);
      if (!docId) {
        stats.failed += 1;
        result.failed += 1;
        continue;
      }

      const payload = encodeFirestoreDoc(preview.type, {
        ...row.item,
        updatedAt: nowIso,
        updatedBy: actorUid,
      });
      delete payload.verifiedAt;
      delete payload.verifiedBy;

      const kind = row.action === 'insert' ? 'created' : 'updated';
      writes.push({ type: preview.type, docId, payload, kind });
      if (kind === 'created') {
        stats.created += 1;
        result.created += 1;
      } else {
        stats.updated += 1;
        result.updated += 1;
      }
    }

    result.byType[preview.type] = stats;
  }

  for (let i = 0; i < writes.length; i += IMPORT_BATCH_LIMIT) {
    const chunk = writes.slice(i, i + IMPORT_BATCH_LIMIT);
    const batch = writeBatch(db);
    for (const op of chunk) {
      const ref = doc(db, 'datasets', datasetId, `draft_${op.type}`, op.docId);
      batch.set(ref, op.payload);
    }
    await batch.commit();
  }

  return result;
}
