import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  type Firestore,
} from 'firebase/firestore';
import type { DraftContentType } from '../data/adminService';
import { createFirestoreAdminService } from '../data/firestoreAdminService';
import { mergeBundleChunks, type BundleChunkDocLike } from '../data/fallbackChain';
import { DatasetConfigSchema } from '../data/schemas';
import type { DatasetConfig } from '../data/types';
import type { DatasetJsonInput } from '../lib/csv';
import { getFirebaseDb } from '../lib/firebase/client';
import { decodeBundleItemsFromFirestore } from '../lib/firebase/firestoreCodec';
import { BUNDLE_TYPES } from '../lib/publish';

export type CsvExportSource = 'drafts' | 'published';

export async function loadDatasetForCsvExport(
  datasetId: string,
  source: CsvExportSource,
  options: { includeDeleted?: boolean; injectedDb?: Firestore } = {},
): Promise<{ config: DatasetConfig; data: DatasetJsonInput }> {
  const db = options.injectedDb ?? getFirebaseDb();
  const svc = createFirestoreAdminService(db);

  if (source === 'drafts') {
    const cfgRes = await svc.getDraftConfig(datasetId);
    if (!cfgRes) {
      throw new Error(`Dataset "${datasetId}" settings were not found.`);
    }
    const wrappers = await Promise.all(
      BUNDLE_TYPES.map((type) => svc.listDraftDocs(datasetId, type)),
    );
    const byType: Record<string, unknown[]> = {};
    BUNDLE_TYPES.forEach((type, idx) => {
      const list = wrappers[idx] ?? [];
      const filtered =
        type === 'locations' && !options.includeDeleted
          ? list.filter((w) => !w.deleted)
          : list;
      byType[type] = filtered.map((w) => w.data);
    });
    return {
      config: cfgRes.config,
      data: byType as unknown as DatasetJsonInput,
    };
  }

  // Published source: read live config/app and live_bundles
  const configSnap = await getDocFromServer(doc(db, 'datasets', datasetId, 'config', 'app'));
  if (!configSnap.exists()) {
    throw new Error(
      `No published live data found for "${datasetId}". Publish drafts first, or switch source to Drafts.`,
    );
  }
  const config = DatasetConfigSchema.parse(configSnap.data());

  const bundlesSnap = await getDocsFromServer(
    collection(db, 'datasets', datasetId, 'live_bundles'),
  );
  const docsByType = new Map<DraftContentType, BundleChunkDocLike[]>();
  for (const d of bundlesSnap.docs) {
    const raw = d.data() as Record<string, unknown>;
    const type = raw.type as DraftContentType | undefined;
    if (!type || !BUNDLE_TYPES.includes(type)) continue;
    const arr = docsByType.get(type) ?? [];
    arr.push({
      id: d.id,
      version: typeof raw.version === 'number' ? raw.version : 0,
      items: Array.isArray(raw.items) ? decodeBundleItemsFromFirestore(type, raw.items) : [],
      parts: Array.isArray(raw.parts) ? (raw.parts as string[]) : undefined,
    });
    docsByType.set(type, arr);
  }

  const out: Record<string, unknown[]> = {};
  for (const type of BUNDLE_TYPES) {
    const merged = mergeBundleChunks(type, docsByType.get(type) ?? []);
    out[type] = merged ? merged.items : [];
  }

  return {
    config,
    data: out as unknown as DatasetJsonInput,
  };
}
