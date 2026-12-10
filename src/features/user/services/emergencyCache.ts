import type { EmergencyContact } from '../../../data/types';
import { getBundledEmergencyContacts } from './bundledEmergency';

const STORAGE_PREFIX = 'cg.emergency.';
const emergencyCacheByDataset = new Map<string, EmergencyContact[]>();
let lastKnownEmergencyContacts: EmergencyContact[] = [];

function readStorage(datasetId: string): EmergencyContact[] {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${datasetId}`);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as EmergencyContact[]) : [];
  } catch {
    return [];
  }
}

function writeStorage(datasetId: string, contacts: EmergencyContact[]): void {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${datasetId}`, JSON.stringify(contacts));
  } catch {
    // Ignore private browsing or storage quota errors
  }
}

export function cacheEmergencyContacts(
  datasetId: string,
  contacts: readonly EmergencyContact[],
): void {
  if (contacts.length === 0) return;
  const sorted = [...contacts].sort((a, b) => a.order - b.order);
  emergencyCacheByDataset.set(datasetId, sorted);
  lastKnownEmergencyContacts = sorted;
  writeStorage(datasetId, sorted);
}

export function getCachedEmergencyContacts(datasetId?: string): EmergencyContact[] {
  if (datasetId) {
    const mem = emergencyCacheByDataset.get(datasetId);
    if (mem && mem.length > 0) return mem;
    const stored = readStorage(datasetId);
    if (stored.length > 0) {
      emergencyCacheByDataset.set(datasetId, stored);
      return stored;
    }
    const bundled = getBundledEmergencyContacts(datasetId);
    if (bundled.length > 0) return bundled;
  }
  return lastKnownEmergencyContacts;
}
