import type { DraftContentType } from '../../data/adminService';
import {
  BUNDLE_SCHEMA_VERSION,
  MAX_BUNDLE_BYTES,
  type LiveBundleDoc,
} from './types';

const encoder = new TextEncoder();

export function utf8ByteLength(value: unknown): number {
  return encoder.encode(JSON.stringify(value)).length;
}

export interface ChunkInput<T> {
  datasetId: string;
  type: DraftContentType;
  version: number;
  publishedAt: unknown;
  publishedBy: { uid: string; name: string };
  items: T[];
  maxBytes?: number;
}

function splitByItemCount<T>(items: T[], maxBytes: number, type: DraftContentType): T[][] {
  if (items.length === 0) return [[]];

  const chunks: T[][] = [];
  let current: T[] = [];

  for (const item of items) {
    const singleSize = utf8ByteLength([item]);
    if (singleSize > maxBytes) {
      throw new Error(
        `Bundle "${type}" contains a single item (${singleSize} bytes) that exceeds the ${maxBytes}-byte chunk limit.`,
      );
    }

    const candidate = [...current, item];
    if (current.length > 0 && utf8ByteLength(candidate) > maxBytes) {
      chunks.push(current);
      current = [item];
    } else {
      current = candidate;
    }
  }

  if (current.length > 0) {
    chunks.push(current);
  }

  return chunks;
}

function splitLocationsByCategory<T extends { category?: string }>(
  items: T[],
  maxBytes: number,
): T[][] {
  if (items.length === 0) return [[]];

  // Group locations by category in stable first-seen order
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = typeof item.category === 'string' && item.category ? item.category : 'other';
    const arr = groups.get(key) ?? [];
    arr.push(item);
    groups.set(key, arr);
  }

  const chunks: T[][] = [];
  let current: T[] = [];

  for (const [, groupItems] of groups) {
    const groupSize = utf8ByteLength(groupItems);
    if (groupSize > maxBytes) {
      if (current.length > 0) {
        chunks.push(current);
        current = [];
      }
      const subChunks = splitByItemCount(groupItems, maxBytes, 'locations');
      chunks.push(...subChunks);
      continue;
    }

    const candidate = [...current, ...groupItems];
    if (current.length > 0 && utf8ByteLength(candidate) > maxBytes) {
      chunks.push(current);
      current = [...groupItems];
    } else {
      current = candidate;
    }
  }

  if (current.length > 0) {
    chunks.push(current);
  }

  return chunks;
}

/**
 * Splits bundle items into one primary doc (`<type>`) and zero or more chunk docs
 * (`<type>__2`, `<type>__3`, ...) if JSON.stringify(items) exceeds maxBytes (default 800 KB).
 */
export function chunkItems<T>(
  input: ChunkInput<T>,
): Array<{ docId: string; data: LiveBundleDoc<T> }> {
  const maxBytes = input.maxBytes ?? MAX_BUNDLE_BYTES;
  const totalBytes = utf8ByteLength(input.items);

  if (totalBytes <= maxBytes) {
    return [
      {
        docId: input.type,
        data: {
          datasetId: input.datasetId,
          type: input.type,
          version: input.version,
          schemaVersion: BUNDLE_SCHEMA_VERSION,
          publishedAt: input.publishedAt,
          publishedBy: input.publishedBy,
          count: input.items.length,
          items: input.items,
        },
      },
    ];
  }

  const itemChunks =
    input.type === 'locations'
      ? splitLocationsByCategory(input.items as Array<T & { category?: string }>, maxBytes)
      : splitByItemCount(input.items, maxBytes, input.type);

  const partIds = itemChunks.map((_, idx) =>
    idx === 0 ? input.type : `${input.type}__${idx + 1}`,
  );

  return itemChunks.map((chunk, idx) => {
    const docId = partIds[idx] ?? input.type;
    const base: LiveBundleDoc<T> = {
      datasetId: input.datasetId,
      type: input.type,
      version: input.version,
      schemaVersion: BUNDLE_SCHEMA_VERSION,
      publishedAt: input.publishedAt,
      publishedBy: input.publishedBy,
      count: input.items.length,
      items: chunk,
    };

    if (idx === 0) {
      base.parts = partIds;
    }

    return { docId, data: base };
  });
}
