import { describe, expect, it, vi } from 'vitest';
import {
  mergeBundleChunks,
  resolveDatasetWithFallback,
} from '../../src/data/fallbackChain';
import type { DatasetData } from '../../src/data/types';

function makeDataset(source: 'live' | 'cache' | 'bundled', version = 'v1'): DatasetData {
  return {
    config: {
      id: 'demo',
      name: { en: 'Demo College' },
      isDemo: true,
      status: 'active',
      languages: ['en'],
      defaultLanguage: 'en',
      timezone: 'Asia/Kolkata',
      supervisor: {
        name: 'Sup',
        role: 'Supervisor',
        email: 'sup@example.invalid',
        phone: '+91 00000 00000',
      },
      qrBaseUrl: 'https://example.invalid/c/demo/l/',
    },
    locations: [],
    journeys: [],
    situations: [],
    ambiguity: [],
    notices: [],
    emergency: [],
    overrides: [],
    meta: {
      source,
      version,
      updatedAt: '2026-12-09T00:00:00.000Z',
    },
  };
}

describe('fallbackChain', () => {
  it('falls back from failed live to cache', async () => {
    const res = await resolveDatasetWithFallback('demo', {
      loadLive: async () => {
        throw new Error('network down');
      },
      loadCache: async () => makeDataset('cache', 'v2'),
      loadBundled: async () => makeDataset('bundled', 'v0'),
    });

    expect(res.status).toBe('ok');
    if (res.status === 'ok') {
      expect(res.data.meta.source).toBe('cache');
      expect(res.data.meta.version).toBe('v2');
    }
  });

  it('falls back from empty cache to bundled', async () => {
    const res = await resolveDatasetWithFallback('demo', {
      loadLive: async () => null,
      loadCache: async () => null,
      loadBundled: async () => makeDataset('bundled', 'v0'),
    });

    expect(res.status).toBe('ok');
    if (res.status === 'ok') {
      expect(res.data.meta.source).toBe('bundled');
    }
  });

  it('serves bundled immediately on timeout and triggers late live upgrade callback', async () => {
    let resolveLive!: (val: DatasetData | null) => void;
    const livePromise = new Promise<DatasetData | null>((r) => {
      resolveLive = r;
    });
    const onLateLiveUpgrade = vi.fn();

    const res = await resolveDatasetWithFallback(
      'demo',
      {
        loadLive: () => livePromise,
        loadCache: async () => null,
        loadBundled: async () => makeDataset('bundled', 'v0'),
      },
      { timeoutMs: 20, onLateLiveUpgrade },
    );

    expect(res.status).toBe('ok');
    if (res.status === 'ok') {
      expect(res.data.meta.source).toBe('bundled');
    }

    const lateData = makeDataset('live', 'v5');
    resolveLive(lateData);
    await new Promise((r) => setTimeout(r, 10));
    expect(onLateLiveUpgrade).toHaveBeenCalledWith(lateData);
  });

  it('returns typed DatasetUnavailable when dataset does not exist anywhere', async () => {
    const res = await resolveDatasetWithFallback('unknown-campus', {
      loadLive: async () => null,
      loadCache: async () => null,
      loadBundled: async () => null,
    });

    expect(res).toEqual({
      status: 'unavailable',
      datasetId: 'unknown-campus',
      reason: 'not_found',
    });
  });

  it('merges complete chunk sets in order and rejects partial or mismatched-version chunk sets', () => {
    const complete = mergeBundleChunks('locations', [
      { id: 'locations__2', version: 3, items: [{ id: 'B' }] },
      { id: 'locations', version: 3, items: [{ id: 'A' }], parts: ['locations', 'locations__2'] },
    ]);
    expect(complete).toEqual({
      items: [{ id: 'A' }, { id: 'B' }],
      version: 3,
      publishedAt: undefined,
    });

    // Missing chunk 2
    const partial = mergeBundleChunks('locations', [
      { id: 'locations', version: 3, items: [{ id: 'A' }], parts: ['locations', 'locations__2'] },
    ]);
    expect(partial).toBeNull();

    // Mismatched chunk version
    const mismatched = mergeBundleChunks('locations', [
      { id: 'locations', version: 3, items: [{ id: 'A' }], parts: ['locations', 'locations__2'] },
      { id: 'locations__2', version: 2, items: [{ id: 'B' }] },
    ]);
    expect(mismatched).toBeNull();
  });
});
