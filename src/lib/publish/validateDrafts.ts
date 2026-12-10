import type { DraftContentMap, DraftContentType } from '../../data/adminService';
import {
  AmbiguityGroupSchema,
  DatasetConfigSchema,
  EmergencyContactSchema,
  JourneySchema,
  LocationSchema,
  NoticeSchema,
  OverrideSchema,
  SituationSchema,
  USER_ROLES,
  missingLanguages,
} from '../../data/schemas';
import type { DatasetConfig, Location } from '../../data/types';
import type { LanguageCode } from '../../i18n/languages';
import { validateDayIntervals } from '../csv/timingGrammar';
import { chunkItems } from './chunker';
import {
  BUNDLE_TYPES,
  getDraftItemId,
  stripDraftMetadata,
  type CollectedDrafts,
  type PublishValidationIssue,
  type RawDraftCollectionMap,
  type TodoVerifyHit,
  type ValidationReport,
} from './types';

const SCHEMA_BY_TYPE = {
  locations: LocationSchema,
  journeys: JourneySchema,
  situations: SituationSchema,
  ambiguity: AmbiguityGroupSchema,
  notices: NoticeSchema,
  emergency: EmergencyContactSchema,
  overrides: OverrideSchema,
} as const;

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

export function collectDrafts(
  config: DatasetConfig,
  rawCollections: Partial<RawDraftCollectionMap>,
): CollectedDrafts {
  const active: DraftContentMap = {
    locations: [],
    journeys: [],
    situations: [],
    ambiguity: [],
    notices: [],
    emergency: [],
    overrides: [],
  };

  const rawActive: RawDraftCollectionMap = {
    locations: [],
    journeys: [],
    situations: [],
    ambiguity: [],
    notices: [],
    emergency: [],
    overrides: [],
  };

  const softDeletedIds: Record<DraftContentType, string[]> = {
    locations: [],
    journeys: [],
    situations: [],
    ambiguity: [],
    notices: [],
    emergency: [],
    overrides: [],
  };

  const totalDraftCounts: Record<DraftContentType, number> = {
    locations: 0,
    journeys: 0,
    situations: 0,
    ambiguity: 0,
    notices: 0,
    emergency: 0,
    overrides: 0,
  };

  for (const type of BUNDLE_TYPES) {
    const list = rawCollections[type] ?? [];
    totalDraftCounts[type] = list.length;

    for (const raw of list) {
      const id = getDraftItemId(type, raw);
      if (raw.deleted === true) {
        softDeletedIds[type].push(id);
        continue;
      }

      const cleaned = stripDraftMetadata(type, raw);
      rawActive[type].push(cleaned);
    }

    rawActive[type].sort((a, b) => getDraftItemId(type, a).localeCompare(getDraftItemId(type, b)));
  }

  return {
    config,
    active,
    rawActive,
    softDeletedIds,
    totalDraftCounts,
  };
}

function scanTodoVerify(
  node: unknown,
  collection: DraftContentType | 'config',
  id: string,
  fieldPath: string,
  hits: TodoVerifyHit[],
): void {
  if (typeof node === 'string') {
    if (node.includes('TODO-VERIFY')) {
      hits.push({ collection, id, field: fieldPath, value: node });
    }
    return;
  }

  if (Array.isArray(node)) {
    node.forEach((entry, index) => {
      scanTodoVerify(entry, collection, id, `${fieldPath}[${index}]`, hits);
    });
    return;
  }

  if (node && typeof node === 'object') {
    for (const [key, val] of Object.entries(node as Record<string, unknown>)) {
      const nextPath = fieldPath ? `${fieldPath}.${key}` : key;
      scanTodoVerify(val, collection, id, nextPath, hits);
    }
  }
}

export interface ValidateDraftsOptions {
  now?: Date;
  maxBundleBytes?: number;
}

export function validateDrafts(
  collected: CollectedDrafts,
  options: ValidateDraftsOptions = {},
): ValidationReport {
  const now = options.now ?? new Date();
  const blockingErrors: PublishValidationIssue[] = [];
  const warnings: PublishValidationIssue[] = [];
  const todoVerifyHits: TodoVerifyHit[] = [];

  // Validate config
  const configParsed = DatasetConfigSchema.safeParse(collected.config);
  if (!configParsed.success) {
    for (const issue of configParsed.error.issues) {
      blockingErrors.push({
        severity: 'error',
        collection: 'config',
        id: collected.config.id ?? 'app',
        field: issue.path.join('.') || '<root>',
        message: issue.message,
      });
    }
  }
  scanTodoVerify(collected.config, 'config', collected.config.id ?? 'app', '', todoVerifyHits);

  // Parse each collection with Zod and check duplicate IDs
  const parsedLocations: Location[] = [];
  const parsedByType: DraftContentMap = {
    locations: [],
    journeys: [],
    situations: [],
    ambiguity: [],
    notices: [],
    emergency: [],
    overrides: [],
  };

  for (const type of BUNDLE_TYPES) {
    const schema = SCHEMA_BY_TYPE[type];
    const seenIds = new Set<string>();

    for (const rawItem of collected.rawActive[type]) {
      const itemId = getDraftItemId(type, rawItem) || '<missing-id>';
      scanTodoVerify(rawItem, type, itemId, '', todoVerifyHits);

      if (itemId !== '<missing-id>') {
        if (seenIds.has(itemId)) {
          blockingErrors.push({
            severity: 'error',
            collection: type,
            id: itemId,
            field: type === 'journeys' ? 'role' : 'id',
            message:
              type === 'journeys'
                ? `Duplicate journey for role "${itemId}"`
                : `Duplicate id "${itemId}" in ${type}`,
          });
        }
        seenIds.add(itemId);
      }

      const parsed = schema.safeParse(rawItem);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          blockingErrors.push({
            severity: 'error',
            collection: type,
            id: itemId,
            field: issue.path.join('.') || '<root>',
            message: issue.message,
          });
        }
        continue;
      }

      (parsedByType[type] as unknown[]).push(parsed.data);
      if (type === 'locations') {
        parsedLocations.push(parsed.data as Location);
      }
    }
  }

  // Update collected.active with validated items
  collected.active = parsedByType;

  // Build active & soft-deleted location id sets
  const activeLocationIds = new Set(parsedLocations.map((loc) => loc.id));
  const softDeletedLocationIds = new Set(collected.softDeletedIds.locations);
  const referencedLocationIds = new Set<string>();

  const checkLocationRef = (
    collection: DraftContentType,
    itemId: string,
    field: string,
    targetLocId: string,
  ): void => {
    if (!activeLocationIds.has(targetLocId)) {
      const reason = softDeletedLocationIds.has(targetLocId)
        ? `references soft-deleted location "${targetLocId}"`
        : `references missing location "${targetLocId}"`;
      blockingErrors.push({
        severity: 'error',
        collection,
        id: itemId,
        field,
        message: reason,
      });
    } else {
      referencedLocationIds.add(targetLocId);
    }
  };

  // Location checks: nearbyIds & timing intervals & warnings
  let emptyReviewedByCount = 0;

  for (const loc of parsedLocations) {
    loc.nearbyIds.forEach((nearbyId, idx) => {
      if (nearbyId === loc.id) {
        blockingErrors.push({
          severity: 'error',
          collection: 'locations',
          id: loc.id,
          field: `nearbyIds[${idx}]`,
          message: `Location "${loc.id}" cannot list itself in nearbyIds`,
        });
      } else {
        checkLocationRef('locations', loc.id, `nearbyIds[${idx}]`, nearbyId);
      }
    });

    let hasAnyTimings = false;
    for (const day of WEEKDAYS) {
      const intervals = loc.timings.weekly[day];
      if (intervals.length > 0) {
        hasAnyTimings = true;
      }
      const checked = validateDayIntervals(intervals);
      for (const err of checked.errors) {
        blockingErrors.push({
          severity: 'error',
          collection: 'locations',
          id: loc.id,
          field: `timings.weekly.${day}`,
          message: err,
        });
      }
      for (const warn of checked.warnings) {
        warnings.push({
          severity: 'warning',
          collection: 'locations',
          id: loc.id,
          field: `timings.weekly.${day}`,
          message: warn,
        });
      }
    }

    if (!loc.open24x7 && !hasAnyTimings) {
      warnings.push({
        severity: 'warning',
        collection: 'locations',
        id: loc.id,
        field: 'timings',
        message: `Location "${loc.id}" has no timings and is not open 24x7`,
      });
    }
    if (loc.tags.length === 0) {
      warnings.push({
        severity: 'warning',
        collection: 'locations',
        id: loc.id,
        field: 'tags',
        message: `Location "${loc.id}" has no search tags`,
      });
    }
    if (loc.documents.length === 0) {
      warnings.push({
        severity: 'warning',
        collection: 'locations',
        id: loc.id,
        field: 'documents',
        message: `Location "${loc.id}" has no documents listed`,
      });
    }
    if (loc.nearbyIds.length === 0) {
      warnings.push({
        severity: 'warning',
        collection: 'locations',
        id: loc.id,
        field: 'nearbyIds',
        message: `Location "${loc.id}" has no nearbyIds`,
      });
    }
    if (Object.keys(loc.reviewedBy).length === 0) {
      emptyReviewedByCount += 1;
    }
  }

  if (emptyReviewedByCount > 0) {
    warnings.push({
      severity: 'warning',
      collection: 'locations',
      id: '*',
      field: 'reviewedBy',
      message: `${emptyReviewedByCount} location(s) have no native-speaker translation review marker (reviewedBy)`,
    });
  }

  // Journeys: contiguous step orders starting at 1 + locationId refs + missing roles warning
  const journeyRolesPresent = new Set<string>();
  for (const journey of parsedByType.journeys) {
    journeyRolesPresent.add(journey.role);
    const sortedOrders = [...journey.steps].map((s) => s.order).sort((a, b) => a - b);
    sortedOrders.forEach((order, idx) => {
      const expected = idx + 1;
      if (order !== expected) {
        blockingErrors.push({
          severity: 'error',
          collection: 'journeys',
          id: journey.role,
          field: `steps[${idx}].order`,
          message: `Journey "${journey.role}" step order expected ${expected}, got ${order} (gaps or duplicates are not allowed)`,
        });
      }
    });

    journey.steps.forEach((step, idx) => {
      checkLocationRef('journeys', journey.role, `steps[${idx}].locationId`, step.locationId);
    });
  }

  for (const role of USER_ROLES) {
    if (!journeyRolesPresent.has(role)) {
      warnings.push({
        severity: 'warning',
        collection: 'journeys',
        id: role,
        field: 'role',
        message: `Role "${role}" has no first-day journey checklist`,
      });
    }
  }

  // Situations: locationIds refs
  for (const sit of parsedByType.situations) {
    sit.locationIds.forEach((locId, idx) => {
      checkLocationRef('situations', sit.id, `locationIds[${idx}]`, locId);
    });
  }

  // Ambiguity: option locationId refs
  for (const group of parsedByType.ambiguity) {
    group.options.forEach((opt, idx) => {
      checkLocationRef('ambiguity', group.id, `options[${idx}].locationId`, opt.locationId);
    });
  }

  // Notices: endAt > startAt, optional locationId ref, expired warning
  for (const notice of parsedByType.notices) {
    if (notice.locationId) {
      checkLocationRef('notices', notice.id, 'locationId', notice.locationId);
    }
    const startMs = Date.parse(notice.startAt);
    const endMs = Date.parse(notice.endAt);
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs)) {
      if (endMs <= startMs) {
        blockingErrors.push({
          severity: 'error',
          collection: 'notices',
          id: notice.id,
          field: 'endAt',
          message: `Notice "${notice.id}" endAt must be strictly after startAt`,
        });
      } else if (endMs < now.getTime()) {
        warnings.push({
          severity: 'warning',
          collection: 'notices',
          id: notice.id,
          field: 'endAt',
          message: `Notice "${notice.id}" has already expired (${notice.endAt})`,
        });
      }
    }
  }

  // Overrides: scope ref, closed/special hours rules & timing interval validation
  for (const ovr of parsedByType.overrides) {
    if (ovr.scope !== 'all') {
      checkLocationRef('overrides', ovr.id, 'scope', ovr.scope);
    }
    if (ovr.type === 'closed' && ovr.hours && ovr.hours.length > 0) {
      blockingErrors.push({
        severity: 'error',
        collection: 'overrides',
        id: ovr.id,
        field: 'hours',
        message: `Override "${ovr.id}" has type "closed" so hours must be empty`,
      });
    }
    if (ovr.type === 'special') {
      if (!ovr.hours || ovr.hours.length === 0) {
        blockingErrors.push({
          severity: 'error',
          collection: 'overrides',
          id: ovr.id,
          field: 'hours',
          message: `Override "${ovr.id}" has type "special" and requires at least one time interval`,
        });
      } else {
        const checked = validateDayIntervals(ovr.hours);
        for (const err of checked.errors) {
          blockingErrors.push({
            severity: 'error',
            collection: 'overrides',
            id: ovr.id,
            field: 'hours',
            message: err,
          });
        }
        for (const warn of checked.warnings) {
          warnings.push({
            severity: 'warning',
            collection: 'overrides',
            id: ovr.id,
            field: 'hours',
            message: warn,
          });
        }
      }
    }
  }

  // Emergency: zero emergency contacts warning
  if (parsedByType.emergency.length === 0) {
    warnings.push({
      severity: 'warning',
      collection: 'emergency',
      id: '*',
      field: 'items',
      message: 'Dataset has zero emergency contacts',
    });
  }

  // Unreferenced locations warning
  for (const loc of parsedLocations) {
    if (!referencedLocationIds.has(loc.id)) {
      warnings.push({
        severity: 'warning',
        collection: 'locations',
        id: loc.id,
        field: 'id',
        message: `Location "${loc.id}" is not referenced by any journey, situation, ambiguity group, notice, override, or nearbyIds`,
      });
    }
  }

  // Missing translations per enabled language
  const enabledLanguages = (collected.config.languages ?? ['en']) as LanguageCode[];
  const missingTranslationsByLang: Partial<Record<LanguageCode, number>> = {};
  const allItemsToCheck: Array<{
    collection: DraftContentType | 'config';
    id: string;
    value: unknown;
  }> = [
    { collection: 'config', id: collected.config.id ?? 'app', value: collected.config },
    ...parsedByType.locations.map((x) => ({
      collection: 'locations' as const,
      id: x.id,
      value: x,
    })),
    ...parsedByType.journeys.map((x) => ({
      collection: 'journeys' as const,
      id: x.role,
      value: x,
    })),
    ...parsedByType.ambiguity.map((x) => ({
      collection: 'ambiguity' as const,
      id: x.id,
      value: x,
    })),
    ...parsedByType.notices.map((x) => ({ collection: 'notices' as const, id: x.id, value: x })),
    ...parsedByType.emergency.map((x) => ({
      collection: 'emergency' as const,
      id: x.id,
      value: x,
    })),
    ...parsedByType.overrides.map((x) => ({
      collection: 'overrides' as const,
      id: x.id,
      value: x,
    })),
  ];

  for (const lang of enabledLanguages) {
    if (lang === 'en') continue;
    let missingCount = 0;
    for (const entry of allItemsToCheck) {
      if (missingLanguages(entry.value, [lang]).length > 0) {
        missingCount += 1;
      }
    }
    if (missingCount > 0) {
      missingTranslationsByLang[lang] = missingCount;
      warnings.push({
        severity: 'warning',
        collection: 'config',
        id: lang,
        field: `languages.${lang}`,
        message: `${missingCount} item(s) have missing "${lang}" translations`,
      });
    }
  }

  // TODO-VERIFY policy: blocking when isDemo === false, loud warning when isDemo === true
  for (const hit of todoVerifyHits) {
    if (collected.config.isDemo) {
      warnings.push({
        severity: 'warning',
        collection: hit.collection,
        id: hit.id,
        field: hit.field,
        message: `Contains TODO-VERIFY marker ("${hit.value}") — demo confirmation required before publish`,
      });
    } else {
      blockingErrors.push({
        severity: 'error',
        collection: hit.collection,
        id: hit.id,
        field: hit.field,
        message: `Contains unverified TODO-VERIFY marker ("${hit.value}")`,
      });
    }
  }

  // Check chunking feasibility for every bundle type
  for (const type of BUNDLE_TYPES) {
    try {
      chunkItems<unknown>({
        datasetId: collected.config.id,
        type,
        version: 1,
        publishedAt: now.toISOString(),
        publishedBy: { uid: 'validator', name: 'validator' },
        items: parsedByType[type] as unknown[],
        maxBytes: options.maxBundleBytes,
      });
    } catch (err) {
      blockingErrors.push({
        severity: 'error',
        collection: type,
        id: '*',
        field: 'items',
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return {
    ok: blockingErrors.length === 0,
    blockingErrors,
    warnings,
    todoVerifyHits,
    missingTranslationsByLang,
  };
}
