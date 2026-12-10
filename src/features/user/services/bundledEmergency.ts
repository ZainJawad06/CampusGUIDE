import demoEmergency from '../../../data/bundled/demo-emergency.json';
import sampleEmergency from '../../../data/bundled/sample-college-emergency.json';
import type { EmergencyContact } from '../../../data/types';

const BUNDLED_EMERGENCY: Record<string, EmergencyContact[]> = {
  demo: demoEmergency as EmergencyContact[],
  'sample-college': sampleEmergency as EmergencyContact[],
};

export function getBundledEmergencyContacts(datasetId: string): EmergencyContact[] {
  const list = BUNDLED_EMERGENCY[datasetId] ?? BUNDLED_EMERGENCY.demo ?? [];
  return [...list].sort((a, b) => a.order - b.order);
}
