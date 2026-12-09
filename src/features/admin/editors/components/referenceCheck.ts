import type {
  AmbiguityGroup,
  Journey,
  Location,
  Notice,
  Override,
  Situation,
} from '../../../../data/types';

export interface LocationReferenceHit {
  collection: 'locations' | 'journeys' | 'situations' | 'ambiguity' | 'notices' | 'overrides';
  id: string;
  detail: string;
}

export function findLocationReferences(
  targetId: string,
  collections: {
    locations?: readonly Location[];
    journeys?: readonly Journey[];
    situations?: readonly Situation[];
    ambiguity?: readonly AmbiguityGroup[];
    notices?: readonly Notice[];
    overrides?: readonly Override[];
  },
): LocationReferenceHit[] {
  const hits: LocationReferenceHit[] = [];

  for (const loc of collections.locations ?? []) {
    if (loc.id !== targetId && !loc.deleted && loc.nearbyIds.includes(targetId)) {
      hits.push({
        collection: 'locations',
        id: loc.id,
        detail: `${loc.name.en} (${loc.id}) lists it in nearbyIds`,
      });
    }
  }

  for (const j of collections.journeys ?? []) {
    if (j.steps.some((s) => s.locationId === targetId)) {
      hits.push({
        collection: 'journeys',
        id: j.role,
        detail: `Journey "${j.role}" (${j.title.en}) includes a step here`,
      });
    }
  }

  for (const sit of collections.situations ?? []) {
    if (sit.locationIds.includes(targetId)) {
      hits.push({
        collection: 'situations',
        id: sit.id,
        detail: `Situation "${sit.id}" routes here`,
      });
    }
  }

  for (const amb of collections.ambiguity ?? []) {
    if (amb.options.some((o) => o.locationId === targetId)) {
      hits.push({
        collection: 'ambiguity',
        id: amb.id,
        detail: `Ambiguity group "${amb.id}" includes this option`,
      });
    }
  }

  for (const n of collections.notices ?? []) {
    if (n.locationId === targetId) {
      hits.push({
        collection: 'notices',
        id: n.id,
        detail: `Notice "${n.id}" is scoped to this location`,
      });
    }
  }

  for (const ovr of collections.overrides ?? []) {
    if (ovr.scope === targetId) {
      hits.push({
        collection: 'overrides',
        id: ovr.id,
        detail: `Override "${ovr.id}" (${ovr.date}) targets this location`,
      });
    }
  }

  return hits;
}
