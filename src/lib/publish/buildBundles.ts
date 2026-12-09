import type { DraftContentMap, DraftContentType } from '../../data/adminService';
import type { Location } from '../../data/types';
import { chunkItems } from './chunker';
import { mergeLiveBundleItems } from './diffAgainstLive';
import {
  BUNDLE_TYPES,
  type BuiltBundleWrite,
  type CollectedDrafts,
  type LiveBundlesMap,
  type PublishDiff,
  type PublishSummary,
  type ValidationReport,
} from './types';

export interface BuildBundlesInput {
  datasetId: string;
  draftActive: DraftContentMap;
  liveBundles: LiveBundlesMap;
  diff: PublishDiff;
  publishedBy: { uid: string; name: string };
  publishedAtFieldValue: unknown;
  verifiedAtIso: string;
  maxBundleBytes?: number;
}

export function buildBundles(input: BuildBundlesInput): BuiltBundleWrite[] {
  const writes: BuiltBundleWrite[] = [];

  for (const type of BUNDLE_TYPES) {
    const typeDiff = input.diff.byType[type];
    if (!typeDiff.hasChanges) {
      continue;
    }

    const existingDocs = input.liveBundles[type] ?? [];
    const primaryExisting = existingDocs[0];
    const previousVersion = primaryExisting?.version ?? 0;
    const nextVersion = previousVersion + 1;

    let itemsToPublish: unknown[] = input.draftActive[type];

    // Stamp verifiedAt/verifiedBy on Locations (the only schema with those fields)
    if (type === 'locations') {
      const liveLocations = mergeLiveBundleItems(
        'locations',
        existingDocs.map((d, idx) => ({
          id: d.parts ? d.parts[idx] : idx === 0 ? 'locations' : `locations__${idx + 1}`,
          parts: d.parts,
          items: d.items,
        })),
      ) as Location[];

      const liveById = new Map<string, Location>(liveLocations.map((l) => [l.id, l]));
      const changedSet = new Set(typeDiff.changed.map((c) => c.id));
      const addedSet = new Set(typeDiff.added);

      itemsToPublish = input.draftActive.locations.map((loc) => {
        if (addedSet.has(loc.id) || changedSet.has(loc.id)) {
          return {
            ...loc,
            verifiedAt: input.verifiedAtIso,
            verifiedBy: input.publishedBy.name,
          };
        }
        const prev = liveById.get(loc.id);
        return {
          ...loc,
          verifiedAt: prev?.verifiedAt ?? input.verifiedAtIso,
          verifiedBy: prev?.verifiedBy ?? input.publishedBy.name,
        };
      });
    }

    const docs = chunkItems({
      datasetId: input.datasetId,
      type,
      version: nextVersion,
      publishedAt: input.publishedAtFieldValue,
      publishedBy: input.publishedBy,
      items: itemsToPublish,
      maxBytes: input.maxBundleBytes,
    });

    const newDocIds = new Set(docs.map((d) => d.docId));
    const existingDocIds = existingDocs.flatMap((d, idx) => {
      if (d.parts && idx === 0) return d.parts;
      return idx === 0 ? [type] : [`${type}__${idx + 1}`];
    });
    const staleDocIds = existingDocIds.filter((id) => !newDocIds.has(id));

    writes.push({
      type,
      version: nextVersion,
      docs,
      staleDocIds,
    });
  }

  return writes;
}

export function summarise(
  collected: CollectedDrafts,
  validation: ValidationReport,
  diff: PublishDiff,
): PublishSummary {
  const counts = {} as Record<DraftContentType, number>;
  const softDeletedCounts = {} as Record<DraftContentType, number>;

  for (const type of BUNDLE_TYPES) {
    counts[type] = collected.active[type].length;
    softDeletedCounts[type] = collected.softDeletedIds[type].length;
  }

  const requiresTodoAck =
    collected.config.isDemo && validation.todoVerifyHits.length > 0;

  return {
    datasetId: collected.config.id,
    isDemo: collected.config.isDemo,
    counts,
    softDeletedCounts,
    validation,
    diff,
    canPublish: validation.ok && diff.hasChanges,
    requiresTodoAck,
    hasChanges: diff.hasChanges,
  };
}
