import type { Location, LocationCategory } from '../../data/types';

export type CategoryThumbKind =
  | 'library'
  | 'canteen'
  | 'medical'
  | 'hostel'
  | 'admin'
  | 'lab'
  | 'gate'
  | 'transport'
  | 'sports'
  | 'default';

export function resolveCategoryThumbKind(
  category: LocationCategory,
  locationId?: string,
  tags?: readonly string[],
): CategoryThumbKind {
  const idUpper = (locationId ?? '').toUpperCase();
  const tagSet = new Set((tags ?? []).map((t) => t.toLowerCase()));

  if (idUpper.includes('LAB') || tagSet.has('lab') || tagSet.has('practical')) return 'lab';
  if (idUpper.includes('LIB') || tagSet.has('library') || tagSet.has('books')) return 'library';

  switch (category) {
    case 'academic':
      return 'library';
    case 'food':
      return 'canteen';
    case 'medical':
      return 'medical';
    case 'hostel':
      return 'hostel';
    case 'admin':
      return 'admin';
    case 'gate':
      return 'gate';
    case 'transport':
      return 'transport';
    case 'sports':
      return 'sports';
    default:
      return 'default';
  }
}

export type ArtefactKind =
  | 'tram_ticket'
  | 'bird_stamp'
  | 'ginkgo_leaf'
  | 'envelope'
  | 'luggage_label'
  | 'id_card'
  | 'brass_book'
  | 'postage_stamp';

/** Selects a fitting physical artefact for a location tile (checklist / nearby rows). */
export function getArtefactKindForLocation(location: Location): ArtefactKind {
  const id = location.id.toUpperCase();
  if (id.includes('FEE') || id.includes('ADM') || id.includes('BUS') || id.includes('TRANSPORT')) {
    return 'tram_ticket';
  }
  if (id.includes('ID-CARD')) return 'id_card';
  if (id.includes('LIB')) return 'bird_stamp';
  if (id.includes('VISITOR') || id.includes('GATE') || id.includes('HOSTEL')) {
    return 'luggage_label';
  }

  switch (location.category) {
    case 'admin':
      return 'tram_ticket';
    case 'academic':
      return 'bird_stamp';
    case 'sports':
    case 'facility':
      return 'ginkgo_leaf';
    case 'transport':
      return 'tram_ticket';
    case 'hostel':
    case 'gate':
      return 'luggage_label';
    case 'food':
      return 'postage_stamp';
    default:
      return 'envelope';
  }
}
