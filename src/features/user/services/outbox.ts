import type { EmergencyContact, FeedbackType } from '../../../data/types';
import type { LanguageCode } from '../../../i18n/languages';
import { sanitizeForLog } from '../../../lib/search/sanitize';

export interface OutboxFeedbackItem {
  datasetId: string;
  type: FeedbackType;
  locationId?: string;
  lang: LanguageCode;
  message: string;
  createdAt: string;
}

export interface OutboxZeroResultItem {
  datasetId: string;
  query: string;
  lang: LanguageCode;
  createdAt: string;
}

const feedbackQueue: OutboxFeedbackItem[] = [];
const zeroResultQueue: OutboxZeroResultItem[] = [];
const loggedQueriesSession = new Set<string>();

/** Module-level emergency cache so /emergency renders offline even without a live data result. */
const emergencyCacheByDataset = new Map<string, EmergencyContact[]>();
let lastKnownEmergencyContacts: EmergencyContact[] = [];

export function cacheEmergencyContacts(datasetId: string, contacts: readonly EmergencyContact[]): void {
  if (contacts.length === 0) return;
  const sorted = [...contacts].sort((a, b) => a.order - b.order);
  emergencyCacheByDataset.set(datasetId, sorted);
  lastKnownEmergencyContacts = sorted;
}

export function getCachedEmergencyContacts(datasetId?: string): EmergencyContact[] {
  if (datasetId) {
    const specific = emergencyCacheByDataset.get(datasetId);
    if (specific && specific.length > 0) return specific;
  }
  return lastKnownEmergencyContacts;
}

/**
 * Queues an anonymous, sanitized visitor feedback item in memory + console.
 */
export function enqueueFeedback(input: {
  datasetId: string;
  type: FeedbackType;
  locationId?: string;
  lang: LanguageCode;
  message: string;
}): OutboxFeedbackItem | null {
  // Sanitize personal identifiers (emails/phones) before queueing
  const cleaned = sanitizeForLog(input.message.slice(0, 300));
  const safeMessage = (cleaned ?? input.message.trim()).slice(0, 300);
  if (!safeMessage) return null;

  const item: OutboxFeedbackItem = {
    datasetId: input.datasetId,
    type: input.type,
    locationId: input.locationId,
    lang: input.lang,
    message: safeMessage,
    createdAt: new Date().toISOString(),
  };

  feedbackQueue.push(item);
  // TODO P5: wire to dataService.submitFeedback(item.datasetId, ...)
  console.log('[CampusGuide outbox:feedback]', item);
  return item;
}

/**
 * Sanitizes, deduplicates per session, and queues a zero-result search query in memory + console.
 */
export function enqueueZeroResultSearch(input: {
  datasetId: string;
  rawQuery: string;
  lang: LanguageCode;
}): OutboxZeroResultItem | null {
  const sanitized = sanitizeForLog(input.rawQuery);
  if (!sanitized) return null;

  const dedupeKey = `${input.datasetId}:${input.lang}:${sanitized.toLowerCase()}`;
  if (loggedQueriesSession.has(dedupeKey)) {
    return null;
  }
  loggedQueriesSession.add(dedupeKey);

  const item: OutboxZeroResultItem = {
    datasetId: input.datasetId,
    query: sanitized,
    lang: input.lang,
    createdAt: new Date().toISOString(),
  };

  zeroResultQueue.push(item);
  // TODO P5: wire to dataService.logSearch(item.datasetId, ...)
  console.log('[CampusGuide outbox:zero-result-search]', item);
  return item;
}

export function getOutboxSnapshot(): {
  feedback: readonly OutboxFeedbackItem[];
  zeroResultSearches: readonly OutboxZeroResultItem[];
} {
  return {
    feedback: [...feedbackQueue],
    zeroResultSearches: [...zeroResultQueue],
  };
}
