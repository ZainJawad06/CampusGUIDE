import { strToU8, zipSync } from 'fflate';
import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  type Firestore,
} from 'firebase/firestore';
import type { DraftContentType } from '../../data/adminService';
import { mergeBundleChunks, type BundleChunkDocLike } from '../../data/fallbackChain';
import {
  AmbiguityGroupSchema,
  DatasetConfigSchema,
  EmergencyContactSchema,
  JourneySchema,
  LocationSchema,
  NoticeSchema,
  OverrideSchema,
  SituationSchema,
} from '../../data/schemas';
import { decodeBundleItemsFromFirestore } from '../../lib/firebase/firestoreCodec';
import { BUNDLE_TYPES } from '../../lib/publish';

const SCHEMAS = {
  locations: LocationSchema.array(),
  journeys: JourneySchema.array(),
  situations: SituationSchema.array(),
  ambiguity: AmbiguityGroupSchema.array(),
  notices: NoticeSchema.array(),
  emergency: EmergencyContactSchema.array(),
  overrides: OverrideSchema.array(),
} as const;

export function buildSnapshotZipBytes(
  datasetId: string,
  files: Record<string, unknown>,
): Uint8Array {
  const entries: Record<string, Uint8Array> = {};
  for (const [filename, content] of Object.entries(files)) {
    entries[`${datasetId}/${filename}`] = strToU8(`${JSON.stringify(content, null, 2)}\n`);
  }
  return zipSync(entries);
}

export async function exportLiveSnapshotZip(
  db: Firestore,
  datasetId: string,
): Promise<{ zipBytes: Uint8Array; counts: Record<string, number> }> {
  const configSnap = await getDocFromServer(doc(db, 'datasets', datasetId, 'config', 'app'));
  if (!configSnap.exists()) {
    throw new Error(
      `No published live config found for "${datasetId}". Publish first before exporting.`,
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

  const files: Record<string, unknown> = { 'config.json': config };
  const counts: Record<string, number> = {};

  for (const type of BUNDLE_TYPES) {
    const docs = docsByType.get(type) ?? [];
    const merged = mergeBundleChunks(type, docs);
    if (!merged) {
      throw new Error(`Live bundle "${type}" is missing or has mismatched chunks.`);
    }
    const validated = SCHEMAS[type].parse(merged.items);
    files[`${type}.json`] = validated;
    counts[type] = validated.length;
  }

  return {
    zipBytes: buildSnapshotZipBytes(datasetId, files),
    counts,
  };
}
