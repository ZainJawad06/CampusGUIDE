import Fuse from 'fuse.js';
import type {
  AmbiguityGroup,
  AmbiguityOption,
  DatasetData,
  Location,
  Situation,
  TermMap,
} from '../../data/types';
import { getOpenStatus } from '../hours';

export { sanitizeForLog } from './sanitize';

export type SearchOutcome =
  | { outcome: 'single'; locationId: string }
  | { outcome: 'ambiguity'; group: AmbiguityGroup; options: AmbiguityOption[] }
  | {
      outcome: 'situation';
      situation: Situation;
      locationIds: string[];
      isEmergency: boolean;
    }
  | { outcome: 'list'; locationIds: string[] }
  | { outcome: 'none' };

export interface SearchOptions {
  /** Injectable current time for deterministic time-aware situation sorting. */
  now?: Date;
}

interface IndexedLocationDoc {
  id: string;
  names: string[];
  altNames: string[];
  tags: string[];
  descriptions: string[];
  whereTexts: string[];
}

interface IndexedSituationDoc {
  situation: Situation;
  phrases: string[];
  tags: string[];
}

export interface CampusSearchIndex {
  dataset: DatasetData;
  activeLocations: Location[];
  locationMap: Map<string, Location>;
  ambiguityEntries: Array<{
    group: AmbiguityGroup;
    normalizedTerms: string[];
    activeOptions: AmbiguityOption[];
  }>;
  situationEntries: IndexedSituationDoc[];
  situationFuse: Fuse<IndexedSituationDoc>;
  locationFuse: Fuse<IndexedLocationDoc>;
  exactNameIndex: Map<string, string[]>;
  tagIndex: Map<string, string[]>;
}

/**
 * Normalizes any multilingual query or indexed string:
 * Unicode NFC, lowercase, strip punctuation (preserving Indic letters & combining marks), collapse spaces, trim.
 */
export function normalizeQuery(input: string): string {
  return input
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function collectTermMapValues(map: TermMap | undefined): string[] {
  if (!map) return [];
  const out: string[] = [];
  for (const list of Object.values(map)) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const norm = normalizeQuery(item);
      if (norm) out.push(norm);
    }
  }
  return out;
}

function collectL10nValues(l10n: Record<string, string | undefined> | undefined): string[] {
  if (!l10n) return [];
  const out: string[] = [];
  for (const val of Object.values(l10n)) {
    if (typeof val !== 'string') continue;
    const norm = normalizeQuery(val);
    if (norm) out.push(norm);
  }
  return out;
}

const TIME_AWARE_TAGS = new Set([
  'food',
  'hungry',
  'eat',
  'lunch',
  'dinner',
  'breakfast',
  'snack',
  'coffee',
  'tea',
  'canteen',
  'cafe',
  'mess',
  'late-night',
  'midnight',
  'drink',
  'water',
]);

function isTimeAwareSituation(situation: Situation, locationMap: Map<string, Location>): boolean {
  if (situation.tags.some((t) => TIME_AWARE_TAGS.has(t.toLowerCase()))) {
    return true;
  }
  const hasFoodLocation = situation.locationIds.some(
    (id) => locationMap.get(id)?.category === 'food',
  );
  return hasFoodLocation;
}

/**
 * Builds a memoizable multilingual search index across all languages in the dataset.
 */
export function createSearchIndex(dataset: DatasetData): CampusSearchIndex {
  const activeLocations = dataset.locations.filter((loc) => !loc.deleted);
  const locationMap = new Map<string, Location>();
  const exactNameIndex = new Map<string, string[]>();
  const tagIndex = new Map<string, string[]>();

  const addToMultiMap = (map: Map<string, string[]>, key: string, id: string) => {
    if (!key) return;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, [id]);
    } else if (!existing.includes(id)) {
      existing.push(id);
    }
  };

  const indexedDocs: IndexedLocationDoc[] = [];

  for (const loc of activeLocations) {
    locationMap.set(loc.id, loc);

    const names = collectL10nValues(loc.name);
    const altNames = collectTermMapValues(loc.altNames);
    const tags = (loc.tags ?? []).map((t) => normalizeQuery(t)).filter(Boolean);
    const descriptions = collectL10nValues(loc.description);
    const whereTexts = collectL10nValues(loc.whereText);

    addToMultiMap(exactNameIndex, normalizeQuery(loc.id), loc.id);
    for (const n of names) addToMultiMap(exactNameIndex, n, loc.id);
    for (const a of altNames) addToMultiMap(exactNameIndex, a, loc.id);
    for (const t of tags) addToMultiMap(tagIndex, t, loc.id);

    indexedDocs.push({
      id: loc.id,
      names,
      altNames,
      tags,
      descriptions,
      whereTexts,
    });
  }

  const ambiguityEntries = dataset.ambiguity
    .map((group) => ({
      group,
      normalizedTerms: collectTermMapValues(group.terms),
      activeOptions: (group.options ?? []).filter((opt) => locationMap.has(opt.locationId)),
    }))
    .filter((entry) => entry.activeOptions.length > 0);

  const situationEntries: IndexedSituationDoc[] = dataset.situations
    .map((situation) => ({
      situation,
      phrases: collectTermMapValues(situation.phrases),
      tags: (situation.tags ?? []).map((t) => normalizeQuery(t)).filter(Boolean),
    }))
    .filter((entry) => (entry.situation.locationIds ?? []).some((id) => locationMap.has(id)));

  const situationFuse = new Fuse(situationEntries, {
    includeScore: true,
    ignoreLocation: true,
    threshold: 0.34,
    minMatchCharLength: 2,
    keys: [
      { name: 'phrases', weight: 0.8 },
      { name: 'tags', weight: 0.2 },
    ],
  });

  const locationFuse = new Fuse(indexedDocs, {
    includeScore: true,
    ignoreLocation: true,
    threshold: 0.38,
    minMatchCharLength: 2,
    keys: [
      { name: 'names', weight: 0.42 },
      { name: 'altNames', weight: 0.3 },
      { name: 'tags', weight: 0.14 },
      { name: 'descriptions', weight: 0.09 },
      { name: 'whereTexts', weight: 0.05 },
    ],
  });

  return {
    dataset,
    activeLocations,
    locationMap,
    ambiguityEntries,
    situationEntries,
    situationFuse,
    locationFuse,
    exactNameIndex,
    tagIndex,
  };
}

function orderSituationLocations(
  situation: Situation,
  index: CampusSearchIndex,
  now: Date,
): string[] {
  const validIds = situation.locationIds.filter((id) => index.locationMap.has(id));
  if (!isTimeAwareSituation(situation, index.locationMap) || validIds.length <= 1) {
    return validIds;
  }

  const scored = validIds.map((id, originalIdx) => {
    const loc = index.locationMap.get(id)!;
    const status = getOpenStatus(loc, index.dataset.overrides, now);
    const rank = status.state === 'open' ? 0 : status.state === 'closing_soon' ? 1 : 2;
    return { id, rank, originalIdx };
  });

  scored.sort((a, b) => a.rank - b.rank || a.originalIdx - b.originalIdx);
  return scored.map((item) => item.id);
}

/**
 * Runs the CampusGuide search pipeline against a pre-built CampusSearchIndex.
 * Score order:
 *   1. Ambiguity-term hit
 *   2. Situation phrase hit (time-aware ordering when applicable)
 *   3. Exact name / altName hit
 *   4. Tag hit
 *   5. Fuzzy name / altNames / description / whereText via Fuse.js
 */
export function runSearchWithIndex(
  query: string,
  index: CampusSearchIndex,
  options: SearchOptions = {},
): SearchOutcome {
  const normalized = normalizeQuery(query);
  if (!normalized) {
    return { outcome: 'none' };
  }

  const now = options.now ?? new Date();

  // 1. Ambiguity-term hit (exact normalized match against any language/roman term)
  for (const entry of index.ambiguityEntries) {
    if (entry.normalizedTerms.includes(normalized)) {
      if (entry.activeOptions.length >= 2) {
        return {
          outcome: 'ambiguity',
          group: entry.group,
          options: entry.activeOptions,
        };
      }
      const sole = entry.activeOptions[0];
      if (sole) {
        return { outcome: 'single', locationId: sole.locationId };
      }
    }
  }

  // 2. Situation phrase hit (exact, containment, or high-confidence fuzzy phrase match)
  let matchedSituation: Situation | null = null;

  // 2a. Exact phrase match
  for (const entry of index.situationEntries) {
    if (entry.phrases.includes(normalized)) {
      matchedSituation = entry.situation;
      break;
    }
  }

  // 2b. Containment or multi-word token overlap against situation phrases (e.g. "hungry and it is 4 pm")
  if (!matchedSituation) {
    const queryTokens = normalized.split(' ').filter((w) => w.length >= 2);
    let bestScore = 0;

    for (const entry of index.situationEntries) {
      // Check if any full phrase is contained inside the user's query
      for (const phrase of entry.phrases) {
        if (phrase.length >= 4 && normalized.includes(phrase)) {
          const score = 10 + phrase.length / 100;
          if (score > bestScore) {
            bestScore = score;
            matchedSituation = entry.situation;
          }
        } else if (normalized.length >= 5 && phrase.includes(normalized)) {
          const score = 8 + normalized.length / 100;
          if (score > bestScore) {
            bestScore = score;
            matchedSituation = entry.situation;
          }
        }
      }

      // Check token overlap with situation tags/phrases for natural-language sentences
      if (queryTokens.length >= 2) {
        let tagHits = 0;
        for (const token of queryTokens) {
          if (entry.tags.includes(token)) {
            tagHits += 1;
          }
        }
        // Check phrase token overlap
        let phraseTokenBest = 0;
        for (const phrase of entry.phrases) {
          const pTokens = phrase.split(' ').filter((w) => w.length >= 2);
          if (pTokens.length === 0) continue;
          const overlap = pTokens.filter((pt) => queryTokens.includes(pt)).length;
          const ratio = overlap / pTokens.length;
          if (overlap >= 2 && ratio >= 0.5 && ratio > phraseTokenBest) {
            phraseTokenBest = ratio;
          }
        }

        const combined = tagHits * 2 + phraseTokenBest * 5;
        if (
          (tagHits >= 2 || phraseTokenBest >= 0.6 || (tagHits >= 1 && phraseTokenBest >= 0.5)) &&
          combined > bestScore
        ) {
          bestScore = combined;
          matchedSituation = entry.situation;
        }
      }
    }
  }

  // 2c. High-confidence Fuse match on situation phrases
  if (!matchedSituation && normalized.length >= 4) {
    const sitResults = index.situationFuse.search(normalized);
    const topSit = sitResults[0];
    if (topSit && (topSit.score ?? 1) <= 0.22) {
      matchedSituation = topSit.item.situation;
    }
  }

  if (matchedSituation) {
    const locationIds = orderSituationLocations(matchedSituation, index, now);
    if (locationIds.length > 0) {
      return {
        outcome: 'situation',
        situation: matchedSituation,
        locationIds,
        isEmergency: matchedSituation.isEmergency,
      };
    }
  }

  // 3. Exact name / altName / ID hit
  const exactMatches = index.exactNameIndex.get(normalized);
  if (exactMatches && exactMatches.length > 0) {
    if (exactMatches.length === 1 && exactMatches[0]) {
      return { outcome: 'single', locationId: exactMatches[0] };
    }
    return { outcome: 'list', locationIds: [...exactMatches] };
  }

  // 4. Tag hit (exact normalized tag or all query tokens match tags)
  const directTagMatches = index.tagIndex.get(normalized);
  if (directTagMatches && directTagMatches.length > 0) {
    if (directTagMatches.length === 1 && directTagMatches[0]) {
      return { outcome: 'single', locationId: directTagMatches[0] };
    }
    return { outcome: 'list', locationIds: [...directTagMatches] };
  }

  // 5. Fuzzy search across all languages' names, altNames, tags, descriptions, whereText
  const fuzzyResults = index.locationFuse.search(normalized);
  if (fuzzyResults.length > 0) {
    const top = fuzzyResults[0]!;
    const second = fuzzyResults[1];
    const topScore = top.score ?? 1;
    const secondScore = second?.score ?? 1;

    // Single clear winner: only one match, or dominant top match with strong margin
    if (fuzzyResults.length === 1 || (topScore <= 0.15 && secondScore - topScore >= 0.2)) {
      return { outcome: 'single', locationId: top.item.id };
    }

    return {
      outcome: 'list',
      locationIds: fuzzyResults.slice(0, 12).map((r) => r.item.id),
    };
  }

  // 5b. Fallback: if a query is a longer sentence mentioning a food/need keyword (e.g. "hungry at 4 pm"), check single-tag match against situations
  const tokens = normalized.split(' ').filter((w) => w.length >= 3);
  for (const token of tokens) {
    const sitByTag = index.situationEntries.find((entry) => entry.tags.includes(token));
    if (sitByTag) {
      const locationIds = orderSituationLocations(sitByTag.situation, index, now);
      if (locationIds.length > 0) {
        return {
          outcome: 'situation',
          situation: sitByTag.situation,
          locationIds,
          isEmergency: sitByTag.situation.isEmergency,
        };
      }
    }
  }

  return { outcome: 'none' };
}

/**
 * Convenience wrapper that builds an index and searches a dataset in one call.
 */
export function searchCampus(
  query: string,
  dataset: DatasetData,
  options: SearchOptions = {},
): SearchOutcome {
  const index = createSearchIndex(dataset);
  return runSearchWithIndex(query, index, options);
}
