import type {
  AdminRole,
  AdminUser,
  AmbiguityGroup,
  DatasetConfig,
  DatasetData,
  EmergencyContact,
  Feedback,
  Journey,
  Location,
  Notice,
  Override,
  SearchLogEntry,
  Situation,
} from './types';

export type DraftContentMap = {
  locations: Location[];
  journeys: Journey[];
  situations: Situation[];
  ambiguity: AmbiguityGroup[];
  notices: Notice[];
  emergency: EmergencyContact[];
  overrides: Override[];
};

export type DraftContentType = keyof DraftContentMap;

/**
 * AdminService defines the write/management contract for the admin portal.
 * Implementations arrive in prompt 3 (Firebase).
 */
export interface AdminService {
  listManagedDatasets(user: AdminUser): Promise<DatasetConfig[]>;
  getDatasetDraft(datasetId: string): Promise<DatasetData | null>;

  listDraftItems<K extends DraftContentType>(
    datasetId: string,
    type: K,
  ): Promise<DraftContentMap[K]>;
  getDraftItem<K extends DraftContentType>(
    datasetId: string,
    type: K,
    id: string,
  ): Promise<DraftContentMap[K][number] | null>;
  saveDraftItems<K extends DraftContentType>(
    datasetId: string,
    type: K,
    items: DraftContentMap[K],
  ): Promise<void>;

  saveDatasetConfig(datasetId: string, config: DatasetConfig): Promise<void>;
  publish(datasetId: string): Promise<{ version: string; publishedAt: string }>;

  importDataset(datasetId: string, payload: Partial<DraftContentMap>): Promise<void>;
  exportDataset(datasetId: string): Promise<DatasetData>;

  createDataset(config: DatasetConfig): Promise<DatasetConfig>;
  setAdminAccess(
    uid: string,
    access: { role: AdminRole; datasetIds: string[]; active: boolean },
  ): Promise<void>;

  listFeedback(datasetId: string): Promise<Feedback[]>;
  listSearchLogs(datasetId: string): Promise<SearchLogEntry[]>;
}
