import type { StoredSearchLog } from '../../data/firestoreAdminService';
import type { LanguageCode } from '../../i18n/languages';

export interface AggregatedSearchQuery {
  key: string;
  normalizedQuery: string;
  displayQuery: string;
  lang: LanguageCode;
  count: number;
  lastSeen: string;
  docIds: string[];
}

export function normalizeQueryForGrouping(raw: string): string {
  return raw.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function aggregateSearchLogs(entries: readonly StoredSearchLog[]): AggregatedSearchQuery[] {
  const map = new Map<string, AggregatedSearchQuery>();

  for (const entry of entries) {
    const norm = normalizeQueryForGrouping(entry.query);
    if (!norm) continue;
    const key = `${entry.lang}::${norm}`;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        key,
        normalizedQuery: norm,
        displayQuery: entry.query.trim(),
        lang: entry.lang,
        count: entry.count || 1,
        lastSeen: entry.createdAt,
        docIds: [entry.docId],
      });
    } else {
      existing.count += entry.count || 1;
      if (entry.createdAt > existing.lastSeen) {
        existing.lastSeen = entry.createdAt;
      }
      existing.docIds.push(entry.docId);
    }
  }

  return [...map.values()].sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return b.lastSeen.localeCompare(a.lastSeen);
  });
}
