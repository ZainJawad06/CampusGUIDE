import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  runTransaction,
  serverTimestamp,
  type Firestore,
} from 'firebase/firestore';
import type { DraftContentType } from '../../data/adminService';
import { DatasetConfigSchema } from '../../data/schemas';
import type { DatasetConfig } from '../../data/types';
import {
  decodeBundleItemsFromFirestore,
  decodeFirestoreDoc,
  encodeBundleItemsForFirestore,
} from '../firebase/firestoreCodec';
import { buildBundles, summarise } from './buildBundles';
import { diffAgainstLive } from './diffAgainstLive';
import {
  BUNDLE_TYPES,
  type LiveBundleDoc,
  type LiveBundlesMap,
  type PublishSummary,
  type RawDraftCollectionMap,
} from './types';
import { collectDrafts, validateDrafts } from './validateDrafts';

export interface PublishCommitResult {
  publishedAt: string;
  versions: Partial<Record<DraftContentType, number>>;
  writtenTypes: DraftContentType[];
  summary: PublishSummary;
}

export async function loadFreshPublishPreview(
  db: Firestore,
  datasetId: string,
): Promise<{
  summary: PublishSummary;
  draftConfig: DatasetConfig;
  liveConfig: DatasetConfig | null;
  liveBundles: LiveBundlesMap;
  rawActive: RawDraftCollectionMap;
  collected: ReturnType<typeof collectDrafts>;
}> {
  const draftConfigSnap = await getDocFromServer(
    doc(db, 'datasets', datasetId, 'draft_config', 'app'),
  );
  if (!draftConfigSnap.exists()) {
    throw new Error(`Missing draft_config/app for dataset "${datasetId}".`);
  }

  const rawDraftConfig = { ...(draftConfigSnap.data() as Record<string, unknown>) };
  delete rawDraftConfig.updatedAt;
  delete rawDraftConfig.updatedBy;
  const draftConfig = DatasetConfigSchema.parse(rawDraftConfig);

  const liveConfigSnap = await getDocFromServer(
    doc(db, 'datasets', datasetId, 'config', 'app'),
  );
  const liveConfig = liveConfigSnap.exists()
    ? DatasetConfigSchema.parse(liveConfigSnap.data())
    : null;

  const rawCollections: Partial<RawDraftCollectionMap> = {};
  await Promise.all(
    BUNDLE_TYPES.map(async (type) => {
      const snap = await getDocsFromServer(
        collection(db, 'datasets', datasetId, `draft_${type}`),
      );
      rawCollections[type] = snap.docs.map((d) =>
        decodeFirestoreDoc(type, d.data() as Record<string, unknown>),
      );
    }),
  );

  const liveBundlesSnap = await getDocsFromServer(
    collection(db, 'datasets', datasetId, 'live_bundles'),
  );
  const liveBundles: LiveBundlesMap = {};
  const docsByType = new Map<DraftContentType, Array<{ docId: string; data: LiveBundleDoc }>>();

  for (const d of liveBundlesSnap.docs) {
    const rawData = d.data() as LiveBundleDoc;
    const type = rawData.type;
    if (type) {
      const data: LiveBundleDoc = {
        ...rawData,
        items: decodeBundleItemsFromFirestore(type, rawData.items ?? []),
      };
      const arr = docsByType.get(type) ?? [];
      arr.push({ docId: d.id, data });
      docsByType.set(type, arr);
    }
  }

  for (const [type, entries] of docsByType) {
    const primary = entries.find((e) => e.docId === type);
    if (primary?.data.parts && primary.data.parts.length > 1) {
      const ordered = primary.data.parts
        .map((pid) => entries.find((e) => e.docId === pid)?.data)
        .filter((x): x is LiveBundleDoc => Boolean(x));
      liveBundles[type] = ordered;
    } else if (primary) {
      liveBundles[type] = [primary.data];
    }
  }

  const collected = collectDrafts(draftConfig, rawCollections);
  const validation = validateDrafts(collected);
  const diff = diffAgainstLive(draftConfig, collected.active, liveConfig, liveBundles);
  const summary = summarise(collected, validation, diff);

  return {
    summary,
    draftConfig,
    liveConfig,
    liveBundles,
    rawActive: collected.rawActive,
    collected,
  };
}

export interface RunPublishOptions {
  acknowledgeDemoTodoVerify?: boolean;
}

export async function runPublish(
  db: Firestore,
  datasetId: string,
  supervisor: { uid: string; name: string },
  options: RunPublishOptions = {},
): Promise<PublishCommitResult> {
  const preview = await loadFreshPublishPreview(db, datasetId);
  const { summary, draftConfig, liveBundles, collected } = preview;

  if (!summary.validation.ok) {
    throw new Error(
      `Cannot publish "${datasetId}": ${summary.validation.blockingErrors.length} blocking error(s) found.`,
    );
  }
  if (!summary.diff.hasChanges) {
    throw new Error('Nothing to publish.');
  }
  if (summary.requiresTodoAck && !options.acknowledgeDemoTodoVerify) {
    throw new Error('Demo dataset contains TODO-VERIFY markers; explicit acknowledgement is required.');
  }

  const verifiedAtIso = new Date().toISOString();
  const writes = buildBundles({
    datasetId,
    draftActive: collected.active,
    liveBundles,
    diff: summary.diff,
    publishedBy: supervisor,
    publishedAtFieldValue: serverTimestamp(),
    verifiedAtIso,
  });

  await runTransaction(db, async (tx) => {
    // Re-read current primary live_bundle versions inside the transaction
    for (const write of writes) {
      const primaryRef = doc(db, 'datasets', datasetId, 'live_bundles', write.type);
      const currentSnap = await tx.get(primaryRef);
      const currentVersion = currentSnap.exists()
        ? ((currentSnap.data() as LiveBundleDoc).version ?? 0)
        : 0;
      const expectedPrevVersion = write.version - 1;
      if (currentVersion !== expectedPrevVersion) {
        throw new Error('Someone else published meanwhile, please review again');
      }
    }

    for (const write of writes) {
      for (const bundleDoc of write.docs) {
        const ref = doc(db, 'datasets', datasetId, 'live_bundles', bundleDoc.docId);
        tx.set(ref, {
          ...bundleDoc.data,
          items: encodeBundleItemsForFirestore(write.type, bundleDoc.data.items),
        });
      }
      for (const staleId of write.staleDocIds) {
        tx.delete(doc(db, 'datasets', datasetId, 'live_bundles', staleId));
      }
    }

    if (summary.diff.configChanged) {
      tx.set(doc(db, 'datasets', datasetId, 'config', 'app'), draftConfig);
    }

    const versions: Partial<Record<DraftContentType, number>> = {};
    for (const write of writes) {
      versions[write.type] = write.version;
    }

    const logRef = doc(collection(db, 'datasets', datasetId, 'publish_log'));
    tx.set(logRef, {
      datasetId,
      versions,
      counts: summary.counts,
      warningsAccepted: summary.validation.warnings.length,
      publishedBy: supervisor,
      publishedAt: serverTimestamp(),
    });
  });

  const versions: Partial<Record<DraftContentType, number>> = {};
  for (const w of writes) {
    versions[w.type] = w.version;
  }

  return {
    publishedAt: verifiedAtIso,
    versions,
    writtenTypes: writes.map((w) => w.type),
    summary,
  };
}
