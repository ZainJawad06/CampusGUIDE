import { z } from 'zod';
import type { DataService } from './dataService';
import {
  AmbiguityGroupSchema,
  DatasetConfigSchema,
  DatasetIdSchema,
  DatasetIndexEntrySchema,
  EmergencyContactSchema,
  FeedbackSchema,
  JourneySchema,
  LocationSchema,
  NoticeSchema,
  OverrideSchema,
  SearchLogEntrySchema,
  SituationSchema,
} from './schemas';
import type {
  DatasetConfig,
  DatasetData,
  DatasetIndexEntry,
  Feedback,
  SearchLogEntry,
} from './types';

export interface MockAdapterOptions {
  baseUrl?: string;
  fetchFn?: typeof fetch;
}

async function fetchJson<T>(
  fetchFn: typeof fetch,
  url: string,
  schema: z.ZodType<T>,
): Promise<T | null> {
  const response = await fetchFn(url);
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: ${response.status} ${response.statusText}`);
  }
  const raw: unknown = await response.json();
  return schema.parse(raw);
}

export function createMockDataService(options: MockAdapterOptions = {}): DataService {
  const baseUrl = (options.baseUrl ?? '/data').replace(/\/+$/, '');
  const fetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));

  const feedbackStore = new Map<string, Feedback[]>();
  const searchLogStore = new Map<string, SearchLogEntry[]>();

  async function loadIndex(): Promise<DatasetIndexEntry[]> {
    const index = await fetchJson(
      fetchFn,
      `${baseUrl}/datasets.json`,
      z.array(DatasetIndexEntrySchema),
    );
    return index ?? [];
  }

  return {
    async listDatasets(): Promise<DatasetConfig[]> {
      const index = await loadIndex();
      const activeEntries = index.filter((entry) => entry.status === 'active');

      const configs = await Promise.all(
        activeEntries.map((entry) =>
          fetchJson(fetchFn, `${baseUrl}/${entry.id}/config.json`, DatasetConfigSchema),
        ),
      );

      return configs.filter((cfg): cfg is DatasetConfig => cfg !== null && cfg.status === 'active');
    },

    async getDataset(datasetId: string): Promise<DatasetData | null> {
      const idCheck = DatasetIdSchema.safeParse(datasetId);
      if (!idCheck.success) {
        return null;
      }

      const index = await loadIndex();
      const indexEntry = index.find((entry) => entry.id === datasetId);
      if (!indexEntry || indexEntry.status !== 'active') {
        return null;
      }

      const prefix = `${baseUrl}/${datasetId}`;
      const config = await fetchJson(fetchFn, `${prefix}/config.json`, DatasetConfigSchema);
      if (!config || config.status !== 'active') {
        return null;
      }

      const [locations, journeys, situations, ambiguity, notices, emergency, overrides] =
        await Promise.all([
          fetchJson(fetchFn, `${prefix}/locations.json`, z.array(LocationSchema)),
          fetchJson(fetchFn, `${prefix}/journeys.json`, z.array(JourneySchema)),
          fetchJson(fetchFn, `${prefix}/situations.json`, z.array(SituationSchema)),
          fetchJson(fetchFn, `${prefix}/ambiguity.json`, z.array(AmbiguityGroupSchema)),
          fetchJson(fetchFn, `${prefix}/notices.json`, z.array(NoticeSchema)),
          fetchJson(fetchFn, `${prefix}/emergency.json`, z.array(EmergencyContactSchema)),
          fetchJson(fetchFn, `${prefix}/overrides.json`, z.array(OverrideSchema)),
        ]);

      const safeLocations = locations ?? [];
      const latestUpdate = safeLocations.reduce<string>((latest, loc) => {
        return loc.updatedAt > latest ? loc.updatedAt : latest;
      }, '2026-01-01T00:00:00.000Z');

      return {
        config,
        locations: safeLocations,
        journeys: journeys ?? [],
        situations: situations ?? [],
        ambiguity: ambiguity ?? [],
        notices: notices ?? [],
        emergency: emergency ?? [],
        overrides: overrides ?? [],
        meta: {
          source: 'bundled',
          version: 'bundled-0.1.0',
          updatedAt: latestUpdate,
        },
      };
    },

    subscribeDataset(
      datasetId: string,
      onData: (data: DatasetData | null) => void,
      onError: (error: Error) => void,
    ): () => void {
      let active = true;

      this.getDataset(datasetId)
        .then((data) => {
          if (active) {
            onData(data);
          }
        })
        .catch((err: unknown) => {
          if (active) {
            onError(err instanceof Error ? err : new Error(String(err)));
          }
        });

      return () => {
        active = false;
      };
    },

    async submitFeedback(datasetId: string, feedback: Feedback): Promise<void> {
      const valid = FeedbackSchema.parse(feedback);
      const existing = feedbackStore.get(datasetId) ?? [];
      existing.push(valid);
      feedbackStore.set(datasetId, existing);
    },

    async logSearch(datasetId: string, entry: SearchLogEntry): Promise<void> {
      const valid = SearchLogEntrySchema.parse(entry);
      const existing = searchLogStore.get(datasetId) ?? [];
      existing.push(valid);
      searchLogStore.set(datasetId, existing);
    },
  };
}
