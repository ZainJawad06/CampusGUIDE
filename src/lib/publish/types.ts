import type { DraftContentMap, DraftContentType } from '../../data/adminService';
import type { DatasetConfig, Location } from '../../data/types';
import type { LanguageCode } from '../../i18n/languages';

export const BUNDLE_TYPES: readonly DraftContentType[] = [
  'locations',
  'journeys',
  'situations',
  'ambiguity',
  'notices',
  'emergency',
  'overrides',
] as const;

export const MAX_BUNDLE_BYTES = 800 * 1024;
export const BUNDLE_SCHEMA_VERSION = 1;

export type DraftDocMeta = {
  deleted?: boolean;
  updatedAt?: string;
  updatedBy?: string;
};

export type RawDraftCollectionMap = {
  locations: Array<Record<string, unknown>>;
  journeys: Array<Record<string, unknown>>;
  situations: Array<Record<string, unknown>>;
  ambiguity: Array<Record<string, unknown>>;
  notices: Array<Record<string, unknown>>;
  emergency: Array<Record<string, unknown>>;
  overrides: Array<Record<string, unknown>>;
};

export interface CollectedDrafts {
  config: DatasetConfig;
  active: DraftContentMap;
  rawActive: RawDraftCollectionMap;
  softDeletedIds: Record<DraftContentType, string[]>;
  totalDraftCounts: Record<DraftContentType, number>;
}

export interface PublishValidationIssue {
  severity: 'error' | 'warning';
  collection: DraftContentType | 'config';
  id: string;
  field: string;
  message: string;
}

export interface TodoVerifyHit {
  collection: DraftContentType | 'config';
  id: string;
  field: string;
  value: string;
}

export interface ValidationReport {
  ok: boolean;
  blockingErrors: PublishValidationIssue[];
  warnings: PublishValidationIssue[];
  todoVerifyHits: TodoVerifyHit[];
  missingTranslationsByLang: Partial<Record<LanguageCode, number>>;
}

export interface ChangedItemDiff {
  id: string;
  changedFields: string[];
}

export interface TypeDiff {
  added: string[];
  changed: ChangedItemDiff[];
  removed: string[];
  hasChanges: boolean;
}

export interface PublishDiff {
  configChanged: boolean;
  configChangedFields: string[];
  byType: Record<DraftContentType, TypeDiff>;
  hasChanges: boolean;
}

export interface LiveBundleDoc<T = unknown> {
  datasetId: string;
  type: DraftContentType;
  version: number;
  schemaVersion: number;
  publishedAt: string | unknown;
  publishedBy: { uid: string; name: string };
  count: number;
  items: T[];
  parts?: string[];
}

export type LiveBundlesMap = Partial<Record<DraftContentType, LiveBundleDoc[]>>;

export interface BuiltBundleWrite {
  type: DraftContentType;
  version: number;
  docs: Array<{ docId: string; data: LiveBundleDoc }>;
  staleDocIds: string[];
}

export interface PublishSummary {
  datasetId: string;
  isDemo: boolean;
  counts: Record<DraftContentType, number>;
  softDeletedCounts: Record<DraftContentType, number>;
  validation: ValidationReport;
  diff: PublishDiff;
  canPublish: boolean;
  requiresTodoAck: boolean;
  hasChanges: boolean;
}

export function getDraftItemId(type: DraftContentType, item: Record<string, unknown>): string {
  if (type === 'journeys') {
    return typeof item.role === 'string' ? item.role : '';
  }
  return typeof item.id === 'string' ? item.id : '';
}

export function getTypedItemId(type: DraftContentType, item: unknown): string {
  if (!item || typeof item !== 'object') return '';
  const rec = item as Record<string, unknown>;
  return getDraftItemId(type, rec);
}

export function stripDraftMetadata(
  type: DraftContentType,
  raw: Record<string, unknown>,
): Record<string, unknown> {
  if (type === 'locations') {
    const copy = { ...raw };
    delete copy.updatedBy;
    return copy;
  }
  const copy = { ...raw };
  delete copy.deleted;
  delete copy.updatedAt;
  delete copy.updatedBy;
  return copy;
}

export type TypedLocation = Location;
