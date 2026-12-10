import type { DraftContentType } from '../../data/adminService';
import type { TimePair } from '../../data/types';

export interface FirestoreTimeInterval {
  open: string;
  close: string;
}

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

function isTimePairTuple(val: unknown): val is TimePair {
  return (
    Array.isArray(val) &&
    val.length === 2 &&
    typeof val[0] === 'string' &&
    typeof val[1] === 'string'
  );
}

function isTimeIntervalObject(val: unknown): val is FirestoreTimeInterval {
  return (
    Boolean(val) &&
    typeof val === 'object' &&
    !Array.isArray(val) &&
    typeof (val as FirestoreTimeInterval).open === 'string' &&
    typeof (val as FirestoreTimeInterval).close === 'string'
  );
}

export function encodeTimePairs(pairs: unknown): FirestoreTimeInterval[] {
  if (!Array.isArray(pairs)) return [];
  return pairs.map((entry) => {
    if (isTimePairTuple(entry)) {
      return { open: entry[0], close: entry[1] };
    }
    if (isTimeIntervalObject(entry)) {
      return { open: entry.open, close: entry.close };
    }
    return { open: '', close: '' };
  });
}

export function decodeTimePairs(entries: unknown): TimePair[] {
  if (!Array.isArray(entries)) return [];
  return entries
    .map((entry): TimePair | null => {
      if (isTimePairTuple(entry)) {
        return [entry[0], entry[1]];
      }
      if (isTimeIntervalObject(entry)) {
        return [entry.open, entry.close];
      }
      return null;
    })
    .filter((pair): pair is TimePair => pair !== null);
}

export function encodeFirestoreDoc(
  type: DraftContentType,
  raw: Record<string, unknown>,
): Record<string, unknown> {
  if (type === 'locations') {
    const timings = raw.timings as { weekly?: Record<string, unknown> } | undefined;
    if (!timings?.weekly || typeof timings.weekly !== 'object') {
      return raw;
    }
    const nextWeekly: Record<string, FirestoreTimeInterval[]> = {};
    for (const day of WEEKDAYS) {
      nextWeekly[day] = encodeTimePairs(timings.weekly[day]);
    }
    return {
      ...raw,
      timings: {
        ...timings,
        weekly: nextWeekly,
      },
    };
  }

  if (type === 'overrides' && 'hours' in raw && raw.hours !== undefined) {
    return {
      ...raw,
      hours: encodeTimePairs(raw.hours),
    };
  }

  return raw;
}

export function decodeFirestoreDoc(
  type: DraftContentType,
  raw: Record<string, unknown>,
): Record<string, unknown> {
  if (type === 'locations') {
    const timings = raw.timings as { weekly?: Record<string, unknown> } | undefined;
    if (!timings?.weekly || typeof timings.weekly !== 'object') {
      return raw;
    }
    const nextWeekly: Record<string, TimePair[]> = {};
    for (const day of WEEKDAYS) {
      nextWeekly[day] = decodeTimePairs(timings.weekly[day]);
    }
    return {
      ...raw,
      timings: {
        ...timings,
        weekly: nextWeekly,
      },
    };
  }

  if (type === 'overrides' && 'hours' in raw && raw.hours !== undefined) {
    return {
      ...raw,
      hours: decodeTimePairs(raw.hours),
    };
  }

  return raw;
}

export function encodeBundleItemsForFirestore<T>(
  type: DraftContentType,
  items: readonly T[],
): unknown[] {
  if (type !== 'locations' && type !== 'overrides') {
    return [...items];
  }
  return items.map((item) => encodeFirestoreDoc(type, item as unknown as Record<string, unknown>));
}

export function decodeBundleItemsFromFirestore(
  type: DraftContentType,
  items: readonly unknown[],
): unknown[] {
  if (type !== 'locations' && type !== 'overrides') {
    return [...items];
  }
  return items.map((item) =>
    item && typeof item === 'object'
      ? decodeFirestoreDoc(type, item as Record<string, unknown>)
      : item,
  );
}
