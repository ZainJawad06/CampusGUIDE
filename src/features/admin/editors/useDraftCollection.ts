import { useCallback, useEffect, useState } from 'react';
import type { DraftContentType } from '../../../data/adminService';
import {
  createFirestoreAdminService,
  type DraftRecordWrapper,
} from '../../../data/firestoreAdminService';
import type { DatasetConfig } from '../../../data/types';

export interface UseDraftCollectionResult {
  config: DatasetConfig | null;
  items: DraftRecordWrapper[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useDraftCollection(
  datasetId: string,
  type: DraftContentType,
): UseDraftCollectionResult {
  const [config, setConfig] = useState<DatasetConfig | null>(null);
  const [items, setItems] = useState<DraftRecordWrapper[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const svc = createFirestoreAdminService();
    const [cfgRes, docs] = await Promise.all([
      svc.getDraftConfig(datasetId),
      svc.listDraftDocs(datasetId, type),
    ]);
    setConfig(cfgRes?.config ?? null);
    setItems(docs);
    setError(null);
  }, [datasetId, type]);

  useEffect(() => {
    let active = true;
    const svc = createFirestoreAdminService();
    Promise.all([svc.getDraftConfig(datasetId), svc.listDraftDocs(datasetId, type)])
      .then(([cfgRes, docs]) => {
        if (!active) return;
        setConfig(cfgRes?.config ?? null);
        setItems(docs);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load drafts.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [datasetId, type]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refresh failed.');
    } finally {
      setLoading(false);
    }
  }, [load]);

  return { config, items, loading, error, refresh };
}
