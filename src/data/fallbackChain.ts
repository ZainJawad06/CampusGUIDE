import type { DatasetData, DatasetSource } from './types';

export const FALLBACK_ORDER: readonly DatasetSource[] = ['live', 'cache', 'bundled'];
export const DEFAULT_FALLBACK_TIMEOUT_MS = 4000;

export interface BundleChunkDocLike<T = unknown> {
  id: string;
  version: number;
  items: T[];
  parts?: string[];
  publishedAt?: string;
}

/**
 * Merges a primary bundle document and any chunk docs in `parts` order.
 * Returns null if the primary doc is missing, any part is missing, or chunk versions differ.
 */
export function mergeBundleChunks<T = unknown>(
  type: string,
  docs: readonly BundleChunkDocLike<T>[],
): { items: T[]; version: number; publishedAt?: string } | null {
  if (docs.length === 0) return null;

  const primary = docs.find((d) => d.id === type);
  if (!primary || !Array.isArray(primary.items) || typeof primary.version !== 'number') {
    return null;
  }

  if (!primary.parts || primary.parts.length <= 1) {
    return {
      items: primary.items,
      version: primary.version,
      publishedAt: primary.publishedAt,
    };
  }

  const byId = new Map<string, BundleChunkDocLike<T>>();
  for (const doc of docs) {
    byId.set(doc.id, doc);
  }

  const merged: T[] = [];
  for (const partId of primary.parts) {
    const partDoc = byId.get(partId);
    if (!partDoc || !Array.isArray(partDoc.items) || partDoc.version !== primary.version) {
      return null;
    }
    merged.push(...partDoc.items);
  }

  return {
    items: merged,
    version: primary.version,
    publishedAt: primary.publishedAt,
  };
}

export interface FallbackLoaders {
  loadLive?: (datasetId: string) => Promise<DatasetData | null>;
  loadCache?: (datasetId: string) => Promise<DatasetData | null>;
  loadBundled: (datasetId: string) => Promise<DatasetData | null>;
}

export type FallbackResolution =
  | { status: 'ok'; data: DatasetData }
  | { status: 'unavailable'; datasetId: string; reason: 'not_found' | 'error' };

export interface FallbackOptions {
  timeoutMs?: number;
  onLateLiveUpgrade?: (data: DatasetData) => void;
}

async function safeCall(
  fn: ((id: string) => Promise<DatasetData | null>) | undefined,
  datasetId: string,
): Promise<DatasetData | null> {
  if (!fn) return null;
  try {
    return await fn(datasetId);
  } catch {
    return null;
  }
}

export async function resolveDatasetWithFallback(
  datasetId: string,
  loaders: FallbackLoaders,
  options: FallbackOptions = {},
): Promise<FallbackResolution> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_FALLBACK_TIMEOUT_MS;

  let timedOut = false;
  let timerId: ReturnType<typeof setTimeout> | undefined;

  const primaryAttempt = (async (): Promise<DatasetData | null> => {
    const live = await safeCall(loaders.loadLive, datasetId);
    if (live) {
      if (timedOut && options.onLateLiveUpgrade) {
        options.onLateLiveUpgrade(live);
      }
      return live;
    }

    const cached = await safeCall(loaders.loadCache, datasetId);
    if (cached) {
      return cached;
    }

    return null;
  })();

  const timeoutPromise = new Promise<'timeout'>((resolve) => {
    timerId = setTimeout(() => {
      timedOut = true;
      resolve('timeout');
    }, timeoutMs);
  });

  const winner = await Promise.race([
    primaryAttempt.then((data) => ({ kind: 'primary' as const, data })),
    timeoutPromise.then(() => ({ kind: 'timeout' as const, data: null })),
  ]);

  if (timerId !== undefined) {
    clearTimeout(timerId);
  }

  if (winner.kind === 'primary' && winner.data) {
    return { status: 'ok', data: winner.data };
  }

  // Either primary returned null or timed out -> serve bundled JSON
  const bundled = await safeCall(loaders.loadBundled, datasetId);
  if (bundled) {
    return { status: 'ok', data: bundled };
  }

  // If bundled is unavailable but primary is still running (unlikely), wait once
  if (winner.kind === 'timeout') {
    const latePrimary = await primaryAttempt;
    if (latePrimary) {
      return { status: 'ok', data: latePrimary };
    }
  }

  return {
    status: 'unavailable',
    datasetId,
    reason: 'not_found',
  };
}

export async function loadWithFallback(
  datasetId: string,
  loaders: FallbackLoaders,
  options?: FallbackOptions,
): Promise<DatasetData | null> {
  const res = await resolveDatasetWithFallback(datasetId, loaders, options);
  return res.status === 'ok' ? res.data : null;
}
