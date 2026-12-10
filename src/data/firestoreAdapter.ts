import {
  addDoc,
  collection,
  doc,
  getDocFromCache,
  getDocFromServer,
  getDocs,
  getDocsFromCache,
  getDocsFromServer,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  type DocumentData,
  type Firestore,
  type QuerySnapshot,
  type Timestamp,
} from 'firebase/firestore';
import { getFirebaseDb } from '../lib/firebase/client';
import { decodeBundleItemsFromFirestore } from '../lib/firebase/firestoreCodec';
import type { DataService } from './dataService';
import {
  DEFAULT_FALLBACK_TIMEOUT_MS,
  mergeBundleChunks,
  resolveDatasetWithFallback,
  type BundleChunkDocLike,
} from './fallbackChain';
import { createMockDataService } from './mockAdapter';
import { ClientWriteGuard, sanitizeFeedbackMessage, sanitizeSearchQuery } from './sanitize';
import {
  AmbiguityGroupSchema,
  DatasetConfigSchema,
  DatasetIdSchema,
  EmergencyContactSchema,
  FeedbackSchema,
  JourneySchema,
  LocationSchema,
  NoticeSchema,
  OverrideSchema,
  SituationSchema,
} from './schemas';
import type {
  AmbiguityGroup,
  DatasetConfig,
  DatasetData,
  DatasetSource,
  EmergencyContact,
  Feedback,
  Journey,
  Location,
  Notice,
  Override,
  SearchLogEntry,
  Situation,
} from './types';

export interface FirestoreAdapterOptions {
  db?: Firestore;
  bundledAdapter?: DataService;
  timeoutMs?: number;
}

const REQUIRED_BUNDLE_TYPES = [
  'locations',
  'journeys',
  'situations',
  'ambiguity',
  'notices',
  'emergency',
  'overrides',
] as const;

type BundleType = (typeof REQUIRED_BUNDLE_TYPES)[number];

/**
 * Node 21+ defines global `navigator` without `navigator.onLine` (`undefined`).
 * Treat non-boolean `onLine` values as online so server listeners emit `'live'`.
 */
export function isRuntimeOnline(): boolean {
  return typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean'
    ? true
    : navigator.onLine;
}

function timestampToIso(value: unknown): string {
  if (!value) return '2026-01-01T00:00:00.000Z';
  if (typeof value === 'string') return value;
  if (typeof (value as Timestamp).toDate === 'function') {
    return (value as Timestamp).toDate().toISOString();
  }
  return '2026-01-01T00:00:00.000Z';
}

function assembleDatasetFromBundleDocs(
  config: DatasetConfig,
  bundleSnap: QuerySnapshot<DocumentData>,
  source: DatasetSource,
): DatasetData | null {
  const docsByType = new Map<BundleType, BundleChunkDocLike[]>();

  for (const snapDoc of bundleSnap.docs) {
    const raw = snapDoc.data() as Record<string, unknown>;
    const type = raw.type as BundleType | undefined;
    if (!type || !REQUIRED_BUNDLE_TYPES.includes(type)) continue;

    const entry: BundleChunkDocLike = {
      id: snapDoc.id,
      version: typeof raw.version === 'number' ? raw.version : 0,
      items: Array.isArray(raw.items) ? decodeBundleItemsFromFirestore(type, raw.items) : [],
      parts: Array.isArray(raw.parts) ? (raw.parts as string[]) : undefined,
      publishedAt: timestampToIso(raw.publishedAt),
    };
    const arr = docsByType.get(type) ?? [];
    arr.push(entry);
    docsByType.set(type, arr);
  }

  const mergedByType = {} as Record<BundleType, unknown[]>;
  const bundleVersions: Record<string, number> = {};
  let latestPublishedAt = '2026-01-01T00:00:00.000Z';

  for (const type of REQUIRED_BUNDLE_TYPES) {
    const docs = docsByType.get(type);
    if (!docs) return null;
    const merged = mergeBundleChunks(type, docs);
    if (!merged) {
      // Partial or mismatched chunk versions -> reject set so fallback kicks in
      return null;
    }
    mergedByType[type] = merged.items;
    bundleVersions[type] = merged.version;
    if (merged.publishedAt && merged.publishedAt > latestPublishedAt) {
      latestPublishedAt = merged.publishedAt;
    }
  }

  const locations = LocationSchema.array().parse(mergedByType.locations) as Location[];
  const journeys = JourneySchema.array().parse(mergedByType.journeys) as Journey[];
  const situations = SituationSchema.array().parse(mergedByType.situations) as Situation[];
  const ambiguity = AmbiguityGroupSchema.array().parse(mergedByType.ambiguity) as AmbiguityGroup[];
  const notices = NoticeSchema.array().parse(mergedByType.notices) as Notice[];
  const emergency = EmergencyContactSchema.array().parse(
    mergedByType.emergency,
  ) as EmergencyContact[];
  const overrides = OverrideSchema.array().parse(mergedByType.overrides) as Override[];

  const versionSummary = Object.entries(bundleVersions)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}:${v}`)
    .join(',');

  return {
    config,
    locations,
    journeys,
    situations,
    ambiguity,
    notices,
    emergency,
    overrides,
    meta: {
      source,
      version: versionSummary || 'v1',
      updatedAt: latestPublishedAt,
      publishedAt: latestPublishedAt,
      bundleVersions,
    },
  };
}

export function createFirestoreDataService(options: FirestoreAdapterOptions = {}): DataService {
  const getDb = () => options.db ?? getFirebaseDb();
  const bundled = options.bundledAdapter ?? createMockDataService();
  const timeoutMs = options.timeoutMs ?? DEFAULT_FALLBACK_TIMEOUT_MS;
  const searchGuard = new ClientWriteGuard({ minIntervalMs: 800 });
  const feedbackGuard = new ClientWriteGuard({ minIntervalMs: 30_000 });

  async function readFirestoreDataset(
    datasetId: string,
    mode: 'server' | 'cache',
  ): Promise<DatasetData | null> {
    const db = getDb();
    const configRef = doc(db, 'datasets', datasetId, 'config', 'app');
    const bundlesRef = collection(db, 'datasets', datasetId, 'live_bundles');

    const [configSnap, bundlesSnap] = await Promise.all([
      mode === 'server' ? getDocFromServer(configRef) : getDocFromCache(configRef),
      mode === 'server' ? getDocsFromServer(bundlesRef) : getDocsFromCache(bundlesRef),
    ]);

    if (!configSnap.exists()) return null;
    const config = DatasetConfigSchema.parse(configSnap.data());
    if (config.status !== 'active') return null;

    return assembleDatasetFromBundleDocs(config, bundlesSnap, mode === 'server' ? 'live' : 'cache');
  }

  return {
    async listDatasets(): Promise<DatasetConfig[]> {
      try {
        const db = getDb();
        const snap = await getDocs(
          query(collection(db, 'datasets'), where('status', '==', 'active')),
        );
        const list: DatasetConfig[] = [];
        for (const d of snap.docs) {
          const data = d.data() as Record<string, unknown>;
          if (data.archived === true) continue;
          const parsed = DatasetConfigSchema.safeParse(data);
          if (parsed.success) {
            list.push(parsed.data);
          }
        }
        return list;
      } catch {
        return bundled.listDatasets();
      }
    },

    async getDataset(datasetId: string): Promise<DatasetData | null> {
      if (!DatasetIdSchema.safeParse(datasetId).success) {
        return null;
      }

      const resolution = await resolveDatasetWithFallback(
        datasetId,
        {
          loadLive: (id) => readFirestoreDataset(id, 'server'),
          loadCache: (id) => readFirestoreDataset(id, 'cache'),
          loadBundled: (id) => bundled.getDataset(id),
        },
        { timeoutMs },
      );

      return resolution.status === 'ok' ? resolution.data : null;
    },

    subscribeDataset(
      datasetId: string,
      onData: (data: DatasetData | null) => void,
      onError: (error: Error) => void,
    ): () => void {
      if (!DatasetIdSchema.safeParse(datasetId).success) {
        onData(null);
        return () => {};
      }

      let db: Firestore;
      try {
        db = getDb();
      } catch {
        // Missing or invalid Firebase config -> serve bundled JSON without erroring
        return bundled.subscribeDataset(datasetId, onData, onError);
      }

      let active = true;
      let latestConfig: DatasetConfig | null = null;
      let latestBundles: QuerySnapshot<DocumentData> | null = null;
      let lastSignature = '';
      let lastAssembled: DatasetData | null = null;
      let deliveredFromFirestore = false;

      const serveBundledFallback = (): void => {
        clearTimeout(fallbackTimer);
        bundled
          .getDataset(datasetId)
          .then((fallbackData) => {
            if (!active || deliveredFromFirestore) return;
            if (fallbackData) {
              lastSignature = `bundled|${fallbackData.meta.version}`;
            }
            onData(fallbackData);
          })
          .catch(() => {
            if (active && !deliveredFromFirestore) {
              onData(null);
            }
          });
      };

      const emitIfReady = (): void => {
        if (!active || !latestConfig || !latestBundles) return;
        if (latestConfig.status !== 'active') {
          if (lastSignature !== 'inactive') {
            lastSignature = 'inactive';
            onData(null);
          }
          return;
        }

        const isOnline = isRuntimeOnline();
        const source: DatasetSource =
          !isOnline || latestBundles.metadata.fromCache ? 'cache' : 'live';
        try {
          const assembled = assembleDatasetFromBundleDocs(latestConfig, latestBundles, source);
          if (!assembled) {
            if (!latestBundles.metadata.fromCache && !deliveredFromFirestore) {
              serveBundledFallback();
            }
            return;
          }
          const sig = `${source}|${JSON.stringify(latestConfig)}|${assembled.meta.version}|${assembled.meta.updatedAt}`;
          if (sig === lastSignature) {
            return;
          }
          lastSignature = sig;
          lastAssembled = assembled;
          deliveredFromFirestore = true;
          clearTimeout(fallbackTimer);
          onData(assembled);
        } catch {
          // Malformed Firestore bundle -> fall back to last good data or bundled JSON
          if (lastAssembled) {
            onData({
              ...lastAssembled,
              meta: { ...lastAssembled.meta, source: 'cache' },
            });
          } else {
            serveBundledFallback();
          }
        }
      };

      const fallbackTimer = setTimeout(() => {
        if (!active || deliveredFromFirestore) return;
        serveBundledFallback();
      }, timeoutMs);

      const handleNetworkChange = (): void => {
        if (!active) return;
        if (lastAssembled && deliveredFromFirestore) {
          const isOnline = isRuntimeOnline();
          const nextSource: DatasetSource =
            !isOnline || latestBundles?.metadata.fromCache ? 'cache' : 'live';
          if (lastAssembled.meta.source !== nextSource) {
            lastAssembled = {
              ...lastAssembled,
              meta: { ...lastAssembled.meta, source: nextSource },
            };
            lastSignature = `${nextSource}|${JSON.stringify(lastAssembled.config)}|${lastAssembled.meta.version}|${lastAssembled.meta.updatedAt}`;
            onData(lastAssembled);
          }
        }
      };

      if (typeof window !== 'undefined') {
        window.addEventListener('online', handleNetworkChange);
        window.addEventListener('offline', handleNetworkChange);
      }

      const handleListenerError = (): void => {
        if (!active) return;
        if (!deliveredFromFirestore) {
          serveBundledFallback();
          return;
        }
        if (lastAssembled && lastAssembled.meta.source !== 'cache') {
          lastAssembled = {
            ...lastAssembled,
            meta: { ...lastAssembled.meta, source: 'cache' },
          };
          onData(lastAssembled);
        }
      };

      const unsubConfig = onSnapshot(
        doc(db, 'datasets', datasetId, 'config', 'app'),
        (snap) => {
          if (!active) return;
          if (!snap.exists()) {
            latestConfig = null;
            if (!snap.metadata.fromCache && !deliveredFromFirestore) {
              clearTimeout(fallbackTimer);
              bundled
                .getDataset(datasetId)
                .then((fallbackData) => {
                  if (!active || deliveredFromFirestore) return;
                  const sig = fallbackData ? `bundled|${fallbackData.meta.version}` : 'missing';
                  if (sig === lastSignature) return;
                  lastSignature = sig;
                  onData(fallbackData);
                })
                .catch(() => {
                  if (!active || deliveredFromFirestore) return;
                  if (lastSignature === 'missing') return;
                  lastSignature = 'missing';
                  onData(null);
                });
            }
            return;
          }
          const parsed = DatasetConfigSchema.safeParse(snap.data());
          if (parsed.success) {
            latestConfig = parsed.data;
            emitIfReady();
          } else if (!snap.metadata.fromCache && !deliveredFromFirestore) {
            serveBundledFallback();
          }
        },
        handleListenerError,
      );

      // ONE collection listener on live_bundles
      const unsubBundles = onSnapshot(
        collection(db, 'datasets', datasetId, 'live_bundles'),
        { includeMetadataChanges: true },
        (snap) => {
          if (!active) return;
          latestBundles = snap;
          emitIfReady();
        },
        handleListenerError,
      );

      return () => {
        active = false;
        clearTimeout(fallbackTimer);
        if (typeof window !== 'undefined') {
          window.removeEventListener('online', handleNetworkChange);
          window.removeEventListener('offline', handleNetworkChange);
        }
        unsubConfig();
        unsubBundles();
      };
    },

    async submitFeedback(datasetId: string, feedback: Feedback): Promise<void> {
      if (!DatasetIdSchema.safeParse(datasetId).success) {
        return;
      }
      const sanitizedMessage = sanitizeFeedbackMessage(feedback.message);
      if (!sanitizedMessage) {
        return;
      }
      const normalized = FeedbackSchema.parse({
        ...feedback,
        message: sanitizedMessage,
        status: 'new',
      });

      const dedupeKey = `fb:${datasetId}:${normalized.type}:${normalized.locationId ?? ''}:${normalized.message}`;
      if (!feedbackGuard.canWrite(dedupeKey)) {
        return;
      }

      const db = getDb();
      const payload: Record<string, unknown> = {
        type: normalized.type,
        lang: normalized.lang,
        message: normalized.message,
        status: 'new',
        createdAt: serverTimestamp(),
      };
      if (normalized.locationId) {
        payload.locationId = normalized.locationId;
      }

      await addDoc(collection(db, 'datasets', datasetId, 'feedback'), payload);
    },

    async logSearch(datasetId: string, entry: SearchLogEntry): Promise<void> {
      if (!DatasetIdSchema.safeParse(datasetId).success) {
        return;
      }
      const sanitizedQuery = sanitizeSearchQuery(entry.query);
      if (!sanitizedQuery) {
        return;
      }
      const dedupeKey = `sl:${datasetId}:${entry.lang}:${sanitizedQuery.toLowerCase()}`;
      if (!searchGuard.canWrite(dedupeKey)) {
        return;
      }

      const db = getDb();
      await addDoc(collection(db, 'datasets', datasetId, 'search_log'), {
        query: sanitizedQuery,
        lang: entry.lang,
        createdAt: serverTimestamp(),
        count: 1,
      });
    },
  };
}
