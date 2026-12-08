import type { DatasetData, DatasetSource } from './types';

/**
 * Documented fallback chain order for loading a dataset:
 *   1. live    (Firestore / network — prompt 3)
 *   2. cache   (IndexedDB / offline cache — prompt 5)
 *   3. bundled (Static JSON in /data/<datasetId>/ — prompt 1)
 *
 * TODO(prompt-3): Implement full live -> cache -> bundled resolution with
 * stale-while-revalidate and offline detection.
 */
export const FALLBACK_ORDER: readonly DatasetSource[] = ['live', 'cache', 'bundled'];

export interface FallbackLoaders {
  loadLive?: (datasetId: string) => Promise<DatasetData | null>;
  loadCache?: (datasetId: string) => Promise<DatasetData | null>;
  loadBundled: (datasetId: string) => Promise<DatasetData | null>;
}

export async function loadWithFallback(
  datasetId: string,
  loaders: FallbackLoaders,
): Promise<DatasetData | null> {
  // TODO(prompt-3): Check live first, then cache, before falling back to bundled JSON.
  if (loaders.loadLive) {
    const live = await loaders.loadLive(datasetId);
    if (live) return live;
  }
  if (loaders.loadCache) {
    const cached = await loaders.loadCache(datasetId);
    if (cached) return cached;
  }
  return loaders.loadBundled(datasetId);
}
