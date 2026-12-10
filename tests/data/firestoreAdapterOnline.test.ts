import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Firestore } from 'firebase/firestore';
import type { DatasetData } from '../../src/data/types';
import { createFsBackedMockDataService } from '../testUtils';

const snapshotCallbacks = vi.hoisted(() => ({
  handlers: [] as Array<(snap: unknown) => void>,
}));

vi.mock('firebase/firestore', async () => {
  const actual = await vi.importActual<typeof import('firebase/firestore')>('firebase/firestore');
  return {
    ...actual,
    doc: (_db: unknown, ...segments: string[]) => ({ path: segments.join('/') }),
    collection: (_db: unknown, ...segments: string[]) => ({ path: segments.join('/') }),
    onSnapshot: (_ref: unknown, arg2: unknown, arg3?: unknown) => {
      const onNext = typeof arg2 === 'function' ? arg2 : arg3;
      if (typeof onNext === 'function') {
        snapshotCallbacks.handlers.push(onNext as (snap: unknown) => void);
      }
      return () => {};
    },
  };
});

import { createFirestoreDataService } from '../../src/data/firestoreAdapter';

describe('firestoreAdapter navigator.onLine runtime handling', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    snapshotCallbacks.handlers.length = 0;
  });

  function setupMockSubscription() {
    const fakeDb = {} as Firestore;
    const service = createFirestoreDataService({
      db: fakeDb,
      bundledAdapter: createFsBackedMockDataService(),
    });
    const emissions: Array<DatasetData | null> = [];
    const unsubscribe = service.subscribeDataset(
      'demo',
      (data) => emissions.push(data),
      () => {},
    );
    return { unsubscribe, emissions };
  }

  async function emitLiveSnapshots() {
    const demoData = await createFsBackedMockDataService().getDataset('demo');
    expect(demoData).not.toBeNull();
    const [onConfigSnap, onBundlesSnap] = snapshotCallbacks.handlers;
    expect(onConfigSnap).toBeTypeOf('function');
    expect(onBundlesSnap).toBeTypeOf('function');

    onConfigSnap!({
      exists: () => true,
      data: () => demoData!.config,
    });

    const bundleEntries: Array<[string, unknown[]]> = [
      ['locations', demoData!.locations],
      ['journeys', demoData!.journeys],
      ['situations', demoData!.situations],
      ['ambiguity', demoData!.ambiguity],
      ['notices', demoData!.notices],
      ['emergency', demoData!.emergency],
      ['overrides', demoData!.overrides],
    ];

    onBundlesSnap!({
      metadata: { fromCache: false },
      docs: bundleEntries.map(([type, items]) => ({
        id: type,
        data: () => ({
          type,
          version: 1,
          items,
          publishedAt: '2026-12-10T00:00:00.000Z',
        }),
      })),
    });
  }

  it('emits source "live" when navigator exists without a boolean navigator.onLine (Node 24)', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(undefined as unknown as boolean);

    const { unsubscribe, emissions } = setupMockSubscription();
    await emitLiveSnapshots();

    expect(emissions).toHaveLength(1);
    expect(emissions[0]?.meta.source).toBe('live');
    unsubscribe();
  });

  it('emits source "cache" when navigator.onLine is false and flips on offline event', async () => {
    const onLineSpy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    const { unsubscribe, emissions } = setupMockSubscription();
    await emitLiveSnapshots();

    expect(emissions).toHaveLength(1);
    expect(emissions[0]?.meta.source).toBe('cache');

    onLineSpy.mockReturnValue(true);
    window.dispatchEvent(new Event('online'));
    expect(emissions).toHaveLength(2);
    expect(emissions[1]?.meta.source).toBe('live');

    onLineSpy.mockReturnValue(false);
    window.dispatchEvent(new Event('offline'));
    expect(emissions).toHaveLength(3);
    expect(emissions[2]?.meta.source).toBe('cache');

    unsubscribe();
  });
});
