import { act, render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppProviders } from '../../src/app/providers';
import { createAppRoutes } from '../../src/app/router';
import type { DataService } from '../../src/data/dataService';
import { resolveDatasetWithFallback } from '../../src/data/fallbackChain';
import { createFirestoreDataService } from '../../src/data/firestoreAdapter';
import type { DatasetData } from '../../src/data/types';
import { createFsBackedMockDataService } from '../testUtils';

describe('WP2 Firestore fallback and bundle updates', () => {
  it('falls back to bundled JSON when Firebase client is unavailable (no crash, no blank screen)', async () => {
    const bundled = createFsBackedMockDataService();
    const service = createFirestoreDataService({
      bundledAdapter: bundled,
      timeoutMs: 25,
    });

    const received = await new Promise<DatasetData | null>((resolve) => {
      const unsub = service.subscribeDataset(
        'demo',
        (data) => {
          resolve(data);
          unsub();
        },
        () => resolve(null),
      );
    });

    expect(received).not.toBeNull();
    expect(received?.config.id).toBe('demo');
    expect(received?.meta.source).toBe('bundled');
    expect(received?.locations.length).toBeGreaterThan(0);
  });

  it('degrades cleanly on blocked domain / quota-exceeded errors to cache or bundled JSON', async () => {
    const bundled = createFsBackedMockDataService();
    const demoData = await bundled.getDataset('demo');
    expect(demoData).not.toBeNull();

    const blockedResult = await resolveDatasetWithFallback('demo', {
      loadLive: async () => {
        throw new Error('PERMISSION_DENIED / blocked domain');
      },
      loadCache: async () => ({
        ...demoData!,
        meta: { ...demoData!.meta, source: 'cache' },
      }),
      loadBundled: (id) => bundled.getDataset(id),
    });

    expect(blockedResult.status).toBe('ok');
    if (blockedResult.status === 'ok') {
      expect(blockedResult.data.meta.source).toBe('cache');
    }

    const quotaAndEmptyCacheResult = await resolveDatasetWithFallback('demo', {
      loadLive: async () => {
        throw new Error('resource-exhausted: Quota exceeded');
      },
      loadCache: async () => null,
      loadBundled: (id) => bundled.getDataset(id),
    });

    expect(quotaAndEmptyCacheResult.status).toBe('ok');
    if (quotaAndEmptyCacheResult.status === 'ok') {
      expect(quotaAndEmptyCacheResult.data.meta.source).toBe('bundled');
    }
  });

  it('shows friendly not-found state without crashing when a live update deletes the viewed location', async () => {
    const bundled = createFsBackedMockDataService();
    const initial = await bundled.getDataset('demo');
    expect(initial).not.toBeNull();

    let emitUpdate: ((data: DatasetData | null) => void) | null = null;
    const liveService: DataService = {
      listDatasets: () => bundled.listDatasets(),
      getDataset: () => Promise.resolve(initial),
      subscribeDataset: (_id, onData) => {
        emitUpdate = onData;
        onData({
          ...initial!,
          meta: { ...initial!.meta, source: 'live', version: 'locations:1' },
        });
        return () => {
          emitUpdate = null;
        };
      },
      submitFeedback: () => Promise.resolve(),
      logSearch: () => Promise.resolve(),
    };

    const router = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/c/demo/l/GATE-MAIN'],
    });

    render(
      <AppProviders dataService={liveService}>
        <RouterProvider router={router} />
      </AppProviders>,
    );

    expect(await screen.findByRole('heading', { name: 'Demo Main Gate' })).toBeInTheDocument();

    act(() => {
      emitUpdate?.({
        ...initial!,
        locations: initial!.locations.filter((loc) => loc.id !== 'GATE-MAIN'),
        meta: { ...initial!.meta, source: 'live', version: 'locations:2' },
      });
    });

    expect(await screen.findByRole('heading', { name: 'Location not found' })).toBeInTheDocument();
  });
});
