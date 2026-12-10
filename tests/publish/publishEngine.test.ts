import { describe, expect, it } from 'vitest';
import type { DatasetConfig, Location } from '../../src/data/types';
import {
  buildBundles,
  chunkItems,
  collectDrafts,
  diffAgainstLive,
  summarise,
  validateDrafts,
  type LiveBundlesMap,
  type RawDraftCollectionMap,
} from '../../src/lib/publish';

function makeConfig(overrides: Partial<DatasetConfig> = {}): DatasetConfig {
  return {
    id: 'test-campus',
    name: { en: 'Test Campus', kn: 'ಟೆಸ್ಟ್ ಕ್ಯಾಂಪಸ್' },
    isDemo: false,
    status: 'active',
    languages: ['en', 'kn'],
    defaultLanguage: 'en',
    timezone: 'Asia/Kolkata',
    supervisor: {
      name: 'Dr. Rao',
      role: 'Supervisor',
      email: 'rao@example.invalid',
      phone: '+91 00000 00001',
    },
    qrBaseUrl: 'https://campus.example.invalid/c/test-campus/l/',
    ...overrides,
  };
}

function makeLocation(overrides: Partial<Location> = {}): Location {
  return {
    id: 'GATE-MAIN',
    category: 'gate',
    name: { en: 'Main Gate', kn: 'ಮುಖ್ಯ ದ್ವಾರ' },
    altNames: { en: ['Front Gate'] },
    description: { en: 'Primary campus entrance', kn: 'ಮುಖ್ಯ ಪ್ರವೇಶ ದ್ವಾರ' },
    whereText: { en: 'South Road', kn: 'ದಕ್ಷಿಣ ರಸ್ತೆ' },
    tags: ['gate'],
    timings: {
      weekly: {
        mon: [['09:00', '17:00']],
        tue: [['09:00', '17:00']],
        wed: [['09:00', '17:00']],
        thu: [['09:00', '17:00']],
        fri: [['09:00', '17:00']],
        sat: [],
        sun: [],
      },
    },
    open24x7: false,
    contacts: [{ label: { en: 'Desk', kn: 'ಡೆಸ್ಕ್' }, phone: '+91 00000 00002' }],
    documents: [{ label: { en: 'ID Card', kn: 'ಗುರುತಿನ ಚೀಟಿ' } }],
    nearbyIds: ['LIB-MAIN'],
    reviewedBy: { en: 'Admin' },
    updatedAt: '2026-12-08T00:00:00.000Z',
    deleted: false,
    ...overrides,
  };
}

function makeLibLocation(overrides: Partial<Location> = {}): Location {
  return makeLocation({
    id: 'LIB-MAIN',
    category: 'academic',
    name: { en: 'Central Library', kn: 'ಕೇಂದ್ರ ಗ್ರಂಥಾಲಯ' },
    nearbyIds: ['GATE-MAIN'],
    ...overrides,
  });
}

function makeBaseRaw(): Partial<RawDraftCollectionMap> {
  const gate = makeLocation();
  const lib = makeLibLocation();
  return {
    locations: [
      gate as unknown as Record<string, unknown>,
      lib as unknown as Record<string, unknown>,
    ],
    journeys: [
      {
        role: 'student',
        title: { en: 'Student Checklist', kn: 'ವಿದ್ಯಾರ್ಥಿ ಪಟ್ಟಿ' },
        steps: [{ order: 1, locationId: 'GATE-MAIN' }],
      },
    ],
    situations: [
      {
        id: 'SIT-BOOKS',
        phrases: { en: ['where is library'] },
        tags: ['books'],
        locationIds: ['LIB-MAIN'],
        isEmergency: false,
      },
    ],
    ambiguity: [
      {
        id: 'AMB-PLACE',
        terms: { en: ['place'] },
        options: [
          { locationId: 'GATE-MAIN', difference: { en: 'Entrance', kn: 'ಪ್ರವೇಶ' } },
          { locationId: 'LIB-MAIN', difference: { en: 'Books', kn: 'ಪುಸ್ತಕಗಳು' } },
        ],
      },
    ],
    notices: [
      {
        id: 'NOT-1',
        text: { en: 'Library open late', kn: 'ಗ್ರಂಥಾಲಯ ತಡವಾಗಿ ತೆರೆದಿರುತ್ತದೆ' },
        startAt: '2026-12-01T08:00:00+05:30',
        endAt: '2026-12-30T20:00:00+05:30',
        severity: 'info',
        locationId: 'LIB-MAIN',
      },
    ],
    emergency: [
      {
        id: 'EMG-1',
        label: { en: 'Security', kn: 'ಭದ್ರತೆ' },
        phone: '+91 00000 00901',
        order: 1,
        icon: 'shield',
      },
    ],
    overrides: [
      {
        id: '2026-12-25_all',
        date: '2026-12-25',
        scope: 'all',
        type: 'closed',
        reason: { en: 'Holiday', kn: 'ರಜೆ' },
      },
    ],
  };
}

describe('publish validation engine', () => {
  it('passes validation cleanly on a complete valid dataset', () => {
    const collected = collectDrafts(makeConfig(), makeBaseRaw());
    const report = validateDrafts(collected, { now: new Date('2026-12-09T10:00:00Z') });
    expect(report.ok).toBe(true);
    expect(report.blockingErrors).toHaveLength(0);
  });

  it('catches Zod failures, missing English, duplicate IDs, and duplicate journey roles', () => {
    const raw = makeBaseRaw();
    raw.locations = [
      { ...makeLocation({ id: 'GATE-MAIN' }), category: 'invalid-cat' } as Record<string, unknown>,
      { ...makeLocation({ id: 'GATE-MAIN' }), name: { en: '   ' } } as Record<string, unknown>,
    ];
    raw.journeys = [
      {
        role: 'student',
        title: { en: 'First' },
        steps: [{ order: 1, locationId: 'GATE-MAIN' }],
      },
      {
        role: 'student',
        title: { en: 'Second' },
        steps: [{ order: 1, locationId: 'GATE-MAIN' }],
      },
    ];

    const collected = collectDrafts(makeConfig(), raw);
    const report = validateDrafts(collected);

    expect(report.ok).toBe(false);
    expect(
      report.blockingErrors.some((e) => e.collection === 'locations' && e.field === 'category'),
    ).toBe(true);
    expect(
      report.blockingErrors.some(
        (e) => e.collection === 'locations' && e.message.includes('Duplicate id'),
      ),
    ).toBe(true);
    expect(
      report.blockingErrors.some((e) => e.collection === 'locations' && e.field === 'name.en'),
    ).toBe(true);
    expect(
      report.blockingErrors.some(
        (e) => e.collection === 'journeys' && e.message.includes('Duplicate journey'),
      ),
    ).toBe(true);
  });

  it('catches broken and soft-deleted location references across all collections', () => {
    const raw = makeBaseRaw();
    // Soft-delete LIB-MAIN while everything still references it
    raw.locations = [
      makeLocation({
        id: 'GATE-MAIN',
        nearbyIds: ['LIB-MAIN', 'MISSING-LOC'],
      }) as unknown as Record<string, unknown>,
      makeLocation({ id: 'LIB-MAIN', deleted: true }) as unknown as Record<string, unknown>,
    ];
    raw.overrides = [
      {
        id: '2026-12-10_LIB-MAIN',
        date: '2026-12-10',
        scope: 'LIB-MAIN',
        type: 'closed',
        reason: { en: 'Cleaning' },
      },
    ];

    const collected = collectDrafts(makeConfig(), raw);
    const report = validateDrafts(collected);

    expect(report.ok).toBe(false);
    const messages = report.blockingErrors.map((e) => `${e.collection}:${e.field}:${e.message}`);
    expect(messages.some((m) => m.includes('locations:nearbyIds[0]:references soft-deleted'))).toBe(
      true,
    );
    expect(messages.some((m) => m.includes('locations:nearbyIds[1]:references missing'))).toBe(
      true,
    );
    expect(
      messages.some((m) => m.includes('situations:locationIds[0]:references soft-deleted')),
    ).toBe(true);
    expect(
      messages.some((m) => m.includes('ambiguity:options[1].locationId:references soft-deleted')),
    ).toBe(true);
    expect(messages.some((m) => m.includes('notices:locationId:references soft-deleted'))).toBe(
      true,
    );
    expect(messages.some((m) => m.includes('overrides:scope:references soft-deleted'))).toBe(true);
  });

  it('catches journey step order gaps, invalid notice dates, invalid overrides, and bad timing intervals', () => {
    const raw = makeBaseRaw();
    raw.journeys = [
      {
        role: 'student',
        title: { en: 'Student' },
        steps: [
          { order: 1, locationId: 'GATE-MAIN' },
          { order: 3, locationId: 'LIB-MAIN' },
        ],
      },
    ];
    raw.notices = [
      {
        id: 'NOT-BAD',
        text: { en: 'Bad range' },
        startAt: '2026-12-10T18:00:00+05:30',
        endAt: '2026-12-10T09:00:00+05:30',
        severity: 'info',
      },
    ];
    raw.overrides = [
      {
        id: 'OVR-BAD-DATE',
        date: '08/12/2026',
        scope: 'all',
        type: 'closed',
        hours: [['09:00', '12:00']],
        reason: { en: 'Bad' },
      },
      {
        id: 'OVR-SPECIAL-EMPTY',
        date: '2026-12-11',
        scope: 'all',
        type: 'special',
        reason: { en: 'Missing hours' },
      },
    ];
    raw.locations = [
      makeLocation({
        id: 'GATE-MAIN',
        timings: {
          weekly: {
            mon: [
              ['09:00', '13:00'],
              ['12:30', '17:00'],
            ],
            tue: [['17:00', '09:00']],
            wed: [],
            thu: [],
            fri: [],
            sat: [],
            sun: [],
          },
        },
      }) as unknown as Record<string, unknown>,
      makeLibLocation() as unknown as Record<string, unknown>,
    ];

    const collected = collectDrafts(makeConfig(), raw);
    const report = validateDrafts(collected);

    expect(report.ok).toBe(false);
    expect(
      report.blockingErrors.some(
        (e) => e.collection === 'journeys' && e.message.includes('expected 2, got 3'),
      ),
    ).toBe(true);
    expect(
      report.blockingErrors.some((e) => e.collection === 'notices' && e.field === 'endAt'),
    ).toBe(true);
    expect(
      report.blockingErrors.some((e) => e.collection === 'overrides' && e.field === 'date'),
    ).toBe(true);
    expect(
      report.blockingErrors.some(
        (e) => e.collection === 'overrides' && e.id === 'OVR-SPECIAL-EMPTY',
      ),
    ).toBe(true);
    expect(
      report.blockingErrors.some(
        (e) =>
          e.collection === 'locations' &&
          e.field === 'timings.weekly.mon' &&
          e.message.includes('overlapping'),
      ),
    ).toBe(true);
    expect(
      report.blockingErrors.some(
        (e) =>
          e.collection === 'locations' &&
          e.field === 'timings.weekly.tue' &&
          e.message.includes('closing time before opening time'),
      ),
    ).toBe(true);
  });

  it('scans TODO-VERIFY recursively across nested L10n and arrays; blocks non-demo and warns demo', () => {
    const raw = makeBaseRaw();
    raw.locations = [
      makeLocation({
        id: 'GATE-MAIN',
        documents: [{ label: { en: 'Bring TODO-VERIFY receipt', kn: 'ರಶೀದಿ' } }],
      }) as unknown as Record<string, unknown>,
      makeLibLocation() as unknown as Record<string, unknown>,
    ];
    raw.situations = [
      {
        id: 'SIT-1',
        phrases: { en: ['help'], roman: ['TODO-VERIFY phrase'] },
        tags: ['help'],
        locationIds: ['GATE-MAIN'],
        isEmergency: false,
      },
    ];

    // Non-demo blocks
    const nonDemoCollected = collectDrafts(makeConfig({ isDemo: false }), raw);
    const nonDemoReport = validateDrafts(nonDemoCollected);
    expect(nonDemoReport.ok).toBe(false);
    expect(nonDemoReport.todoVerifyHits).toHaveLength(2);
    expect(
      nonDemoReport.blockingErrors.some((e) => e.field.includes('documents[0].label.en')),
    ).toBe(true);

    // Demo warns and requires explicit acknowledgement
    const demoCollected = collectDrafts(makeConfig({ isDemo: true }), raw);
    const demoReport = validateDrafts(demoCollected);
    expect(demoReport.ok).toBe(true);
    expect(demoReport.todoVerifyHits).toHaveLength(2);
    expect(demoReport.warnings.filter((w) => w.message.includes('TODO-VERIFY'))).toHaveLength(2);

    const diff = diffAgainstLive(demoCollected.config, demoCollected.active, null, {});
    const summary = summarise(demoCollected, demoReport, diff);
    expect(summary.requiresTodoAck).toBe(true);
    expect(summary.canPublish).toBe(true);
  });

  it('produces all expected non-blocking warnings', () => {
    const raw: Partial<RawDraftCollectionMap> = {
      locations: [
        makeLocation({
          id: 'LONELY-LOC',
          name: { en: 'Lonely Spot' }, // missing kn
          timings: {
            weekly: { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] },
          },
          open24x7: false,
          tags: [],
          documents: [],
          nearbyIds: [],
          reviewedBy: {},
        }) as unknown as Record<string, unknown>,
      ],
      journeys: [],
      situations: [],
      ambiguity: [],
      notices: [
        {
          id: 'NOT-EXPIRED',
          text: { en: 'Old notice', kn: 'ಹಳೆಯ ಸೂಚನೆ' },
          startAt: '2026-01-01T08:00:00+05:30',
          endAt: '2026-01-02T08:00:00+05:30',
          severity: 'info',
          locationId: 'LONELY-LOC',
        },
      ],
      emergency: [],
      overrides: [],
    };
    // Keep another unreferenced location so unreferenced warning also fires
    raw.locations!.push(
      makeLocation({ id: 'UNREF-LOC', nearbyIds: [] }) as unknown as Record<string, unknown>,
    );

    const collected = collectDrafts(makeConfig(), raw);
    const report = validateDrafts(collected, { now: new Date('2026-12-09T10:00:00Z') });

    expect(report.ok).toBe(true);
    const warnMsgs = report.warnings.map((w) => w.message);
    expect(warnMsgs.some((m) => m.includes('has no timings'))).toBe(true);
    expect(warnMsgs.some((m) => m.includes('has no search tags'))).toBe(true);
    expect(warnMsgs.some((m) => m.includes('has no documents listed'))).toBe(true);
    expect(warnMsgs.some((m) => m.includes('has no nearbyIds'))).toBe(true);
    expect(warnMsgs.some((m) => m.includes('zero emergency contacts'))).toBe(true);
    expect(warnMsgs.some((m) => m.includes('has no first-day journey checklist'))).toBe(true);
    expect(warnMsgs.some((m) => m.includes('has already expired'))).toBe(true);
    expect(warnMsgs.some((m) => m.includes('reviewedBy'))).toBe(true);
    expect(warnMsgs.some((m) => m.includes('not referenced'))).toBe(true);
    expect(report.missingTranslationsByLang.kn).toBeGreaterThan(0);
  });
});

describe('diff, stamping, no-op publish, and chunking', () => {
  it('detects added, changed fields, removed items while ignoring verifiedAt/verifiedBy/publishedAt', () => {
    const config = makeConfig();
    const collected1 = collectDrafts(config, makeBaseRaw());
    validateDrafts(collected1);

    const diff1 = diffAgainstLive(config, collected1.active, null, {});
    expect(diff1.hasChanges).toBe(true);

    const bundles1 = buildBundles({
      datasetId: config.id,
      draftActive: collected1.active,
      liveBundles: {},
      diff: diff1,
      publishedBy: { uid: 'sup-1', name: 'Dr. Rao' },
      publishedAtFieldValue: '2026-12-09T10:00:00.000Z',
      verifiedAtIso: '2026-12-09T10:00:00.000Z',
    });

    const liveBundles: LiveBundlesMap = {};
    for (const w of bundles1) {
      liveBundles[w.type] = w.docs.map((d) => d.data);
    }

    // Re-run with identical drafts (live has verifiedAt/verifiedBy stamped) -> no-op publish
    const collectedSame = collectDrafts(config, makeBaseRaw());
    validateDrafts(collectedSame);
    const diffSame = diffAgainstLive(config, collectedSame.active, config, liveBundles);
    expect(diffSame.hasChanges).toBe(false);

    // Modify GATE-MAIN tags and add a new emergency contact
    const modifiedRaw = makeBaseRaw();
    modifiedRaw.locations = [
      makeLocation({ id: 'GATE-MAIN', tags: ['gate', 'updated'] }) as unknown as Record<
        string,
        unknown
      >,
      makeLibLocation() as unknown as Record<string, unknown>,
    ];
    modifiedRaw.emergency = [
      ...(modifiedRaw.emergency ?? []),
      {
        id: 'EMG-2',
        label: { en: 'Medical', kn: 'ವೈದ್ಯಕೀಯ' },
        phone: '+91 00000 00902',
        order: 2,
        icon: 'medical',
      },
    ];

    const collected2 = collectDrafts(config, modifiedRaw);
    validateDrafts(collected2);
    const diff2 = diffAgainstLive(config, collected2.active, config, liveBundles);

    expect(diff2.hasChanges).toBe(true);
    expect(diff2.byType.locations.changed).toEqual([{ id: 'GATE-MAIN', changedFields: ['tags'] }]);
    expect(diff2.byType.emergency.added).toEqual(['EMG-2']);
    expect(diff2.byType.notices.hasChanges).toBe(false);

    const bundles2 = buildBundles({
      datasetId: config.id,
      draftActive: collected2.active,
      liveBundles,
      diff: diff2,
      publishedBy: { uid: 'sup-2', name: 'Prof. Iyer' },
      publishedAtFieldValue: '2026-12-09T11:00:00.000Z',
      verifiedAtIso: '2026-12-09T11:00:00.000Z',
    });

    // Only locations and emergency rewritten, at version 2
    expect(bundles2.map((b) => `${b.type}:v${b.version}`)).toEqual([
      'locations:v2',
      'emergency:v2',
    ]);

    const locWrite = bundles2.find((b) => b.type === 'locations')!;
    const publishedLocations = locWrite.docs[0]!.data.items as Location[];
    const gate = publishedLocations.find((l) => l.id === 'GATE-MAIN')!;
    const lib = publishedLocations.find((l) => l.id === 'LIB-MAIN')!;

    // Changed item gets new stamp; unchanged item preserves original stamp
    expect(gate.verifiedAt).toBe('2026-12-09T11:00:00.000Z');
    expect(gate.verifiedBy).toBe('Prof. Iyer');
    expect(lib.verifiedAt).toBe('2026-12-09T10:00:00.000Z');
    expect(lib.verifiedBy).toBe('Dr. Rao');
  });

  it('chunks large location bundles by category and non-location bundles by count', () => {
    const bigText = 'A'.repeat(600);
    const largeLocations: Location[] = [];
    const categories = ['gate', 'academic', 'food', 'medical', 'hostel'] as const;
    for (let i = 0; i < 20; i++) {
      const cat = categories[i % categories.length]!;
      largeLocations.push(
        makeLocation({
          id: `LOC-${String(i).padStart(2, '0')}`,
          category: cat,
          description: { en: bigText },
          nearbyIds: [],
        }),
      );
    }

    const docs = chunkItems({
      datasetId: 'test-campus',
      type: 'locations',
      version: 3,
      publishedAt: '2026-12-09T00:00:00.000Z',
      publishedBy: { uid: 'u1', name: 'Sup' },
      items: largeLocations,
      maxBytes: 6000,
    });

    expect(docs.length).toBeGreaterThan(1);
    const primary = docs[0]!;
    expect(primary.docId).toBe('locations');
    expect(primary.data.parts).toEqual(docs.map((d) => d.docId));
    expect(docs.every((d) => d.data.version === 3)).toBe(true);
    const totalCount = docs.reduce((sum, d) => sum + d.data.items.length, 0);
    expect(totalCount).toBe(20);

    // Non-location chunking
    const largeSituations = Array.from({ length: 12 }, (_, idx) => ({
      id: `SIT-${idx}`,
      phrases: { en: [bigText] },
      tags: ['tag'],
      locationIds: ['LOC-00'],
      isEmergency: false,
    }));

    const sitDocs = chunkItems({
      datasetId: 'test-campus',
      type: 'situations',
      version: 2,
      publishedAt: '2026-12-09T00:00:00.000Z',
      publishedBy: { uid: 'u1', name: 'Sup' },
      items: largeSituations,
      maxBytes: 2500,
    });
    expect(sitDocs.length).toBeGreaterThan(1);
    expect(sitDocs[0]!.data.parts?.length).toBe(sitDocs.length);

    // Unchunkable single item throws
    expect(() =>
      chunkItems({
        datasetId: 'test-campus',
        type: 'notices',
        version: 1,
        publishedAt: 'now',
        publishedBy: { uid: 'u1', name: 'Sup' },
        items: [{ id: 'BIG', text: { en: 'X'.repeat(5000) } }],
        maxBytes: 1000,
      }),
    ).toThrow(/exceeds/);
  });
});
