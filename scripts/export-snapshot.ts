import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Firestore } from 'firebase-admin/firestore';
import type { DraftContentType } from '../src/data/adminService';
import { mergeBundleChunks, type BundleChunkDocLike } from '../src/data/fallbackChain';
import { decodeBundleItemsFromFirestore } from '../src/lib/firebase/firestoreCodec';
import {
  AmbiguityGroupSchema,
  DatasetConfigSchema,
  EmergencyContactSchema,
  JourneySchema,
  LocationSchema,
  NoticeSchema,
  OverrideSchema,
  SituationSchema,
} from '../src/data/schemas';
import { BUNDLE_TYPES } from '../src/lib/publish';
import {
  getAdminClients,
  hasFlag,
  parseFlagValue,
  resolveScriptTarget,
} from './firebaseAdminHelper';

const SCHEMAS = {
  locations: LocationSchema.array(),
  journeys: JourneySchema.array(),
  situations: SituationSchema.array(),
  ambiguity: AmbiguityGroupSchema.array(),
  notices: NoticeSchema.array(),
  emergency: EmergencyContactSchema.array(),
  overrides: OverrideSchema.array(),
} as const;

export async function exportDatasetSnapshot(
  db: Firestore,
  datasetId: string,
  outDir: string,
): Promise<{ outDir: string; counts: Record<string, number> }> {
  const dsRef = db.collection('datasets').doc(datasetId);
  const configSnap = await dsRef.collection('config').doc('app').get();
  if (!configSnap.exists) {
    throw new Error(`Dataset "${datasetId}" has no live config/app document.`);
  }
  const config = DatasetConfigSchema.parse(configSnap.data());

  const bundlesSnap = await dsRef.collection('live_bundles').get();
  const docsByType = new Map<string, BundleChunkDocLike[]>();
  for (const d of bundlesSnap.docs) {
    const raw = d.data() as Record<string, unknown>;
    const type = typeof raw.type === 'string' ? (raw.type as DraftContentType) : '';
    if (!type) continue;
    const arr = docsByType.get(type) ?? [];
    arr.push({
      id: d.id,
      version: typeof raw.version === 'number' ? raw.version : 0,
      items: Array.isArray(raw.items) ? decodeBundleItemsFromFirestore(type, raw.items) : [],
      parts: Array.isArray(raw.parts) ? (raw.parts as string[]) : undefined,
    });
    docsByType.set(type, arr);
  }

  await fs.mkdir(outDir, { recursive: true });
  await fs.writeFile(path.join(outDir, 'config.json'), JSON.stringify(config, null, 2) + '\n');

  const counts: Record<string, number> = {};
  for (const type of BUNDLE_TYPES) {
    const docs = docsByType.get(type) ?? [];
    const merged = mergeBundleChunks(type, docs);
    if (!merged) {
      throw new Error(
        `Dataset "${datasetId}" live bundle "${type}" is missing or has mismatched chunks.`,
      );
    }
    const validated = SCHEMAS[type].parse(merged.items);
    counts[type] = validated.length;
    await fs.writeFile(
      path.join(outDir, `${type}.json`),
      JSON.stringify(validated, null, 2) + '\n',
    );
  }

  return { outDir, counts };
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const target = resolveScriptTarget(argv);
  const datasetId = parseFlagValue(argv, 'dataset');
  if (!datasetId) {
    throw new Error(
      'Usage: npm run export:snapshot -- --dataset <id> [--to-fallback] [--prod --confirm-project <projectId>]',
    );
  }

  const toFallback = hasFlag(argv, 'to-fallback');
  const outDir = toFallback
    ? path.resolve(process.cwd(), 'public', 'data', datasetId)
    : path.resolve(process.cwd(), 'snapshot-out', datasetId);

  const { db } = getAdminClients(target);
  const res = await exportDatasetSnapshot(db, datasetId, outDir);
  console.log(`✓ Exported snapshot for "${datasetId}" to ${res.outDir}:`, res.counts);
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  void main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  });
}
