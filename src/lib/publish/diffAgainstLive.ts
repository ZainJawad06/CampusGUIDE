import type { DraftContentMap, DraftContentType } from '../../data/adminService';
import type { DatasetConfig } from '../../data/types';
import {
  BUNDLE_TYPES,
  getTypedItemId,
  type ChangedItemDiff,
  type LiveBundlesMap,
  type PublishDiff,
  type TypeDiff,
} from './types';

const IGNORED_COMPARE_KEYS = new Set(['verifiedAt', 'verifiedBy', 'publishedAt']);

function normalizeForCompare(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(normalizeForCompare);
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    const keys = Object.keys(value as Record<string, unknown>).sort();
    for (const key of keys) {
      if (IGNORED_COMPARE_KEYS.has(key)) continue;
      const val = (value as Record<string, unknown>)[key];
      if (val !== undefined) {
        out[key] = normalizeForCompare(val);
      }
    }
    return out;
  }
  return value;
}

export function deepEqualIgnoringPublishStamps(a: unknown, b: unknown): boolean {
  return JSON.stringify(normalizeForCompare(a)) === JSON.stringify(normalizeForCompare(b));
}

export function getChangedTopLevelFields(
  prevItem: Record<string, unknown>,
  nextItem: Record<string, unknown>,
): string[] {
  const keys = new Set([...Object.keys(prevItem), ...Object.keys(nextItem)]);
  const changed: string[] = [];
  for (const key of [...keys].sort()) {
    if (IGNORED_COMPARE_KEYS.has(key)) continue;
    if (!deepEqualIgnoringPublishStamps(prevItem[key], nextItem[key])) {
      changed.push(key);
    }
  }
  return changed;
}

export function mergeLiveBundleItems(
  type: DraftContentType,
  docs: readonly { id?: string; parts?: string[]; items?: unknown[] }[] | undefined,
): unknown[] {
  if (!docs || docs.length === 0) return [];
  const primary = docs.find((d) => d.id === type) ?? docs[0];
  if (!primary) return [];

  if (!primary.parts || primary.parts.length <= 1) {
    return Array.isArray(primary.items) ? primary.items : [];
  }

  const byId = new Map<string, { items?: unknown[] }>();
  for (const d of docs) {
    if (d.id) byId.set(d.id, d);
  }

  const merged: unknown[] = [];
  for (const partId of primary.parts) {
    const partDoc = byId.get(partId);
    if (partDoc && Array.isArray(partDoc.items)) {
      merged.push(...partDoc.items);
    }
  }
  return merged;
}

export function diffAgainstLive(
  draftConfig: DatasetConfig,
  draftActive: DraftContentMap,
  liveConfig: DatasetConfig | null,
  liveBundles: LiveBundlesMap,
): PublishDiff {
  const configChangedFields = liveConfig
    ? getChangedTopLevelFields(
        liveConfig as unknown as Record<string, unknown>,
        draftConfig as unknown as Record<string, unknown>,
      )
    : Object.keys(draftConfig).sort();

  const configChanged = liveConfig === null || configChangedFields.length > 0;

  const byType = {} as Record<DraftContentType, TypeDiff>;
  let anyTypeChanged = false;

  for (const type of BUNDLE_TYPES) {
    const liveDocs = liveBundles[type];
    const liveItems = mergeLiveBundleItems(
      type,
      liveDocs?.map((d, idx) => ({
        id: d.parts ? d.parts[idx] : idx === 0 ? type : `${type}__${idx + 1}`,
        parts: d.parts,
        items: d.items,
      })),
    );

    const liveMap = new Map<string, Record<string, unknown>>();
    for (const item of liveItems) {
      const id = getTypedItemId(type, item);
      if (id && item && typeof item === 'object') {
        liveMap.set(id, item as Record<string, unknown>);
      }
    }

    const draftMap = new Map<string, Record<string, unknown>>();
    for (const item of draftActive[type]) {
      const id = getTypedItemId(type, item);
      if (id && item && typeof item === 'object') {
        draftMap.set(id, item as Record<string, unknown>);
      }
    }

    const added: string[] = [];
    const changed: ChangedItemDiff[] = [];
    const removed: string[] = [];

    for (const [id, draftItem] of draftMap) {
      const prevItem = liveMap.get(id);
      if (!prevItem) {
        added.push(id);
      } else {
        const changedFields = getChangedTopLevelFields(prevItem, draftItem);
        if (changedFields.length > 0) {
          changed.push({ id, changedFields });
        }
      }
    }

    for (const id of liveMap.keys()) {
      if (!draftMap.has(id)) {
        removed.push(id);
      }
    }

    added.sort();
    changed.sort((a, b) => a.id.localeCompare(b.id));
    removed.sort();

    // Also treat missing initial live bundle as changed even if 0 items (initial publish creates empty bundles)
    const missingInitialBundle = !liveDocs || liveDocs.length === 0;
    const hasChanges =
      missingInitialBundle || added.length > 0 || changed.length > 0 || removed.length > 0;

    if (hasChanges) {
      anyTypeChanged = true;
    }

    byType[type] = {
      added,
      changed,
      removed,
      hasChanges,
    };
  }

  return {
    configChanged,
    configChangedFields,
    byType,
    hasChanges: configChanged || anyTypeChanged,
  };
}
