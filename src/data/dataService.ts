import type { DatasetConfig, DatasetData, Feedback, SearchLogEntry } from './types';

export interface DataService {
  /** Returns public (active) datasets only. */
  listDatasets(): Promise<DatasetConfig[]>;

  /** Loads a single public dataset bundle, or null if not found / not public. */
  getDataset(datasetId: string): Promise<DatasetData | null>;

  /** Subscribes to dataset updates. Returns an unsubscribe function. */
  subscribeDataset(
    datasetId: string,
    onData: (data: DatasetData | null) => void,
    onError: (error: Error) => void,
  ): () => void;

  /** Submits visitor feedback for a dataset. */
  submitFeedback(datasetId: string, feedback: Feedback): Promise<void>;

  /** Records a search log entry for analytics. */
  logSearch(datasetId: string, entry: SearchLogEntry): Promise<void>;
}
