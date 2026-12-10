import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import type { DraftContentType } from '../src/data/adminService';
import { DatasetConfigSchema, DatasetIndexEntrySchema } from '../src/data/schemas';
import {
  decodeBundleItemsFromFirestore,
  encodeBundleItemsForFirestore,
  encodeFirestoreDoc,
} from '../src/lib/firebase/firestoreCodec';
import {
  BUNDLE_TYPES,
  buildBundles,
  collectDrafts,
  diffAgainstLive,
  getDraftItemId,
  summarise,
  validateDrafts,
  type LiveBundleDoc,
  type LiveBundlesMap,
  type RawDraftCollectionMap,
} from '../src/lib/publish';
import {
  getAdminClients,
  hasFlag,
  parseFlagValue,
  resolveScriptTarget,
} from './firebaseAdminHelper';

export interface SeedOptions {
  dataRoot: string;
  datasetFilter: string; // datasetId or 'all'
  overwrite: boolean;
  allowTodoVerify: boolean;
  publishValidNonDemo: boolean;
  actorUid?: string;
  actorName?: string;
}

export interface SeedDatasetResult {
  datasetId: string;
  isDemo: boolean;
  draftsWritten: number;
  published: boolean;
  skippedReason?: string;
  versions?: Partial<Record<DraftContentType, number>>;
}

async function readJson<T>(filePath: string): Promise<T> {
  const raw = await fs.readFile(filePath, 'utf-8');
  return JSON.parse(raw) as T;
}

export async function seedDatasetToFirestore(
  db: Firestore,
  datasetId: string,
  options: Omit<SeedOptions, 'datasetFilter'>,
): Promise<SeedDatasetResult> {
  const dsDir = path.join(options.dataRoot, datasetId);
  const configRaw = await readJson<unknown>(path.join(dsDir, 'config.json'));
  const config = DatasetConfigSchema.parse(configRaw);

  const rawCollections: Partial<RawDraftCollectionMap> = {};
  for (const type of BUNDLE_TYPES) {
    rawCollections[type] = await readJson<Array<Record<string, unknown>>>(
      path.join(dsDir, `${type}.json`),
    );
  }

  // Safety check: refuse to overwrite non-empty drafts unless --overwrite is passed
  if (!options.overwrite) {
    const existingLocs = await db
      .collection('datasets')
      .doc(datasetId)
      .collection('draft_locations')
      .limit(1)
      .get();
    if (!existingLocs.empty) {
      throw new Error(
        `Dataset "${datasetId}" already has drafts in Firestore. Re-run with --overwrite to replace them.`,
      );
    }
  }

  const actorUid = options.actorUid ?? 'seed-script';
  const actorName = options.actorName ?? 'Seed Script';
  const dsRef = db.collection('datasets').doc(datasetId);

  const existingDs = await dsRef.get();
  await dsRef.set(
    {
      ...config,
      createdAt: existingDs.exists
        ? (existingDs.data()?.createdAt ?? FieldValue.serverTimestamp())
        : FieldValue.serverTimestamp(),
      createdBy: existingDs.exists ? (existingDs.data()?.createdBy ?? actorUid) : actorUid,
    },
    { merge: true },
  );

  await dsRef
    .collection('draft_config')
    .doc('app')
    .set({
      ...config,
      updatedAt: new Date().toISOString(),
      updatedBy: actorUid,
    });

  // Clear existing drafts when --overwrite is set
  if (options.overwrite) {
    for (const type of BUNDLE_TYPES) {
      const colRef = dsRef.collection(`draft_${type}`);
      const snap = await colRef.get();
      for (let i = 0; i < snap.docs.length; i += 400) {
        const batch = db.batch();
        for (const d of snap.docs.slice(i, i + 400)) {
          batch.delete(d.ref);
        }
        await batch.commit();
      }
    }
  }

  let draftsWritten = 0;
  for (const type of BUNDLE_TYPES) {
    const items = rawCollections[type] ?? [];
    for (let i = 0; i < items.length; i += 400) {
      const batch = db.batch();
      for (const item of items.slice(i, i + 400)) {
        const id = getDraftItemId(type, item);
        if (!id) {
          throw new Error(`Missing id/role in ${datasetId}/${type}.json`);
        }
        const ref = dsRef.collection(`draft_${type}`).doc(id);
        batch.set(ref, encodeFirestoreDoc(type, item));
        draftsWritten += 1;
      }
      await batch.commit();
    }
  }

  // Decide whether to publish through the shared Publish engine
  const shouldAttemptPublish = config.isDemo || options.publishValidNonDemo;
  if (!shouldAttemptPublish) {
    return {
      datasetId,
      isDemo: config.isDemo,
      draftsWritten,
      published: false,
      skippedReason: 'Non-demo dataset loaded into drafts only (pass --publish-valid to publish)',
    };
  }

  const collected = collectDrafts(config, rawCollections);
  const validation = validateDrafts(collected);

  if (!validation.ok) {
    return {
      datasetId,
      isDemo: config.isDemo,
      draftsWritten,
      published: false,
      skippedReason: `Validation failed (${validation.blockingErrors.length} blocking error(s)); drafts loaded only`,
    };
  }

  if (config.isDemo && validation.todoVerifyHits.length > 0 && !options.allowTodoVerify) {
    throw new Error(
      `Demo dataset "${datasetId}" contains ${validation.todoVerifyHits.length} TODO-VERIFY marker(s). Pass --allow-todo-verify to publish demo drafts.`,
    );
  }

  const liveConfigSnap = await dsRef.collection('config').doc('app').get();
  const liveConfig = liveConfigSnap.exists
    ? DatasetConfigSchema.parse(liveConfigSnap.data())
    : null;

  const liveBundlesSnap = await dsRef.collection('live_bundles').get();
  const liveBundles: LiveBundlesMap = {};
  const byType = new Map<DraftContentType, Array<{ docId: string; data: LiveBundleDoc }>>();
  for (const d of liveBundlesSnap.docs) {
    const rawData = d.data() as LiveBundleDoc;
    if (rawData.type) {
      const data: LiveBundleDoc = {
        ...rawData,
        items: decodeBundleItemsFromFirestore(rawData.type, rawData.items ?? []),
      };
      const arr = byType.get(rawData.type) ?? [];
      arr.push({ docId: d.id, data });
      byType.set(rawData.type, arr);
    }
  }
  for (const [type, entries] of byType) {
    const primary = entries.find((e) => e.docId === type);
    if (primary?.data.parts && primary.data.parts.length > 1) {
      liveBundles[type] = primary.data.parts
        .map((pid) => entries.find((e) => e.docId === pid)?.data)
        .filter((x): x is LiveBundleDoc => Boolean(x));
    } else if (primary) {
      liveBundles[type] = [primary.data];
    }
  }

  const diff = diffAgainstLive(config, collected.active, liveConfig, liveBundles);
  const summary = summarise(collected, validation, diff);
  if (!diff.hasChanges) {
    return {
      datasetId,
      isDemo: config.isDemo,
      draftsWritten,
      published: false,
      skippedReason: 'Live bundles already match drafts (nothing to publish)',
    };
  }

  const verifiedAtIso = new Date().toISOString();
  const writes = buildBundles({
    datasetId,
    draftActive: collected.active,
    liveBundles,
    diff,
    publishedBy: { uid: actorUid, name: actorName },
    publishedAtFieldValue: FieldValue.serverTimestamp(),
    verifiedAtIso,
  });

  await db.runTransaction(async (tx) => {
    for (const write of writes) {
      const primaryRef = dsRef.collection('live_bundles').doc(write.type);
      const snap = await tx.get(primaryRef);
      const currentVersion = snap.exists ? ((snap.data() as LiveBundleDoc).version ?? 0) : 0;
      if (currentVersion !== write.version - 1) {
        throw new Error('Concurrent publish detected during seed.');
      }
    }

    for (const write of writes) {
      for (const bundleDoc of write.docs) {
        tx.set(dsRef.collection('live_bundles').doc(bundleDoc.docId), {
          ...bundleDoc.data,
          items: encodeBundleItemsForFirestore(write.type, bundleDoc.data.items),
        });
      }
      for (const staleId of write.staleDocIds) {
        tx.delete(dsRef.collection('live_bundles').doc(staleId));
      }
    }

    if (diff.configChanged) {
      tx.set(dsRef.collection('config').doc('app'), config);
    }

    const versions: Partial<Record<DraftContentType, number>> = {};
    for (const write of writes) {
      versions[write.type] = write.version;
    }

    const logRef = dsRef.collection('publish_log').doc();
    tx.set(logRef, {
      datasetId,
      versions,
      counts: summary.counts,
      warningsAccepted: summary.validation.warnings.length,
      publishedBy: { uid: actorUid, name: actorName },
      publishedAt: FieldValue.serverTimestamp(),
    });
  });

  const versions: Partial<Record<DraftContentType, number>> = {};
  for (const w of writes) {
    versions[w.type] = w.version;
  }

  return {
    datasetId,
    isDemo: config.isDemo,
    draftsWritten,
    published: true,
    versions,
  };
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const target = resolveScriptTarget(argv);
  const { db } = getAdminClients(target);

  const datasetFilter = parseFlagValue(argv, 'dataset') ?? 'all';
  const overwrite = hasFlag(argv, 'overwrite');
  const allowTodoVerify = hasFlag(argv, 'allow-todo-verify');
  const publishValidNonDemo = hasFlag(argv, 'publish-valid');
  const dataRoot = path.resolve(process.cwd(), 'public', 'data');

  const indexRaw = await readJson<unknown>(path.join(dataRoot, 'datasets.json'));
  const entries = DatasetIndexEntrySchema.array().parse(indexRaw);
  const selectedIds =
    datasetFilter === 'all'
      ? entries.map((e) => e.id)
      : entries.filter((e) => e.id === datasetFilter).map((e) => e.id);

  if (selectedIds.length === 0) {
    throw new Error(`No matching dataset found for --dataset ${datasetFilter}`);
  }

  console.log(
    `Seeding [${selectedIds.join(', ')}] into project "${target.projectId}" (${target.prod ? 'PRODUCTION' : 'EMULATOR'})...`,
  );

  for (const id of selectedIds) {
    const res = await seedDatasetToFirestore(db, id, {
      dataRoot,
      overwrite,
      allowTodoVerify,
      publishValidNonDemo,
    });
    console.log(
      `  ✓ ${res.datasetId}: ${res.draftsWritten} draft doc(s), published=${res.published}` +
        (res.versions ? ` versions=${JSON.stringify(res.versions)}` : '') +
        (res.skippedReason ? ` (${res.skippedReason})` : ''),
    );
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  void main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  });
}
