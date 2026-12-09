import { describe, expect, it } from 'vitest';
import type { DraftRecordWrapper } from '../../src/data/firestoreAdminService';
import {
  buildCsvImportSession,
  detectUploadedCsvFile,
  serializeCsvRows,
} from '../../src/lib/csv';

describe('CSV Import Session Preview & Collision Policy', () => {
  it('classifies new, update, unchanged, and error rows and honors skip/update policies + existing draft location union', () => {
    const locCsv = serializeCsvRows('locations', [
      {
        id: 'LOC-EXISTING',
        category: 'academic',
        deleted: 'FALSE',
        name_en: 'Existing Same',
        whereText_en: 'Block A',
        open24x7: 'FALSE',
        timings_mon: '09:00-17:00',
      },
      {
        id: 'LOC-CHANGED',
        category: 'academic',
        deleted: 'FALSE',
        name_en: 'Updated Name',
        whereText_en: 'Block B',
        open24x7: 'FALSE',
      },
      {
        id: 'LOC-NEW',
        category: 'food',
        deleted: 'FALSE',
        name_en: 'New Cafe',
        whereText_en: 'Block C',
        open24x7: 'FALSE',
      },
      {
        id: 'bad_id',
        category: 'food',
        deleted: 'FALSE',
        name_en: 'Bad Row',
        whereText_en: 'Block D',
        open24x7: 'FALSE',
      },
    ]);

    const noticeCsv = serializeCsvRows('notices', [
      {
        id: 'NOT-1',
        text_en: 'Notice referencing draft-only location',
        startAt: '2026-12-08 09:00',
        endAt: '2026-12-08 17:00',
        severity: 'info',
        locationId: 'DRAFT-ONLY-LOC',
      },
      {
        id: 'NOT-2',
        text_en: 'Notice referencing newly uploaded location',
        startAt: '2026-12-08 09:00',
        endAt: '2026-12-08 17:00',
        severity: 'info',
        locationId: 'LOC-NEW',
      },
      {
        id: 'NOT-BAD-REF',
        text_en: 'Missing ref',
        startAt: '2026-12-08 09:00',
        endAt: '2026-12-08 17:00',
        severity: 'info',
        locationId: 'NON-EXISTENT',
      },
    ]);

    const existingLocations: DraftRecordWrapper[] = [
      {
        docId: 'LOC-EXISTING',
        deleted: false,
        updatedAt: '2026-12-01T00:00:00.000Z',
        data: {
          id: 'LOC-EXISTING',
          category: 'academic',
          name: { en: 'Existing Same' },
          altNames: {},
          whereText: { en: 'Block A' },
          tags: [],
          timings: {
            weekly: {
              mon: [['09:00', '17:00']],
              tue: [],
              wed: [],
              thu: [],
              fri: [],
              sat: [],
              sun: [],
            },
          },
          open24x7: false,
          contacts: [],
          documents: [],
          nearbyIds: [],
          reviewedBy: {},
          updatedAt: '2026-12-01T00:00:00.000Z',
          deleted: false,
        },
      },
      {
        docId: 'LOC-CHANGED',
        deleted: false,
        updatedAt: '2026-12-01T00:00:00.000Z',
        data: {
          id: 'LOC-CHANGED',
          category: 'academic',
          name: { en: 'Old Name' },
          altNames: {},
          whereText: { en: 'Block B' },
          tags: [],
          timings: { weekly: { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] } },
          open24x7: false,
          contacts: [],
          documents: [],
          nearbyIds: [],
          reviewedBy: {},
          updatedAt: '2026-12-01T00:00:00.000Z',
          deleted: false,
        },
      },
      {
        docId: 'DRAFT-ONLY-LOC',
        deleted: false,
        data: { id: 'DRAFT-ONLY-LOC' },
      },
    ];

    const files = [
      detectUploadedCsvFile('1', 'locations.csv', locCsv.length, locCsv, false),
      detectUploadedCsvFile('2', 'notices.csv', noticeCsv.length, noticeCsv, false),
    ];

    const sessionSkip = buildCsvImportSession(
      files,
      { languages: ['en'], timezone: 'Asia/Kolkata' },
      { locations: existingLocations },
      { policyByType: { locations: 'skip' } },
    );

    const locPreview = sessionSkip.previews.find((p) => p.type === 'locations')!;
    expect(locPreview.counts).toEqual({ new: 1, update: 1, unchanged: 1, error: 1 });
    expect(locPreview.rows.find((r) => r.key === 'LOC-CHANGED')?.action).toBe('skip');

    const notPreview = sessionSkip.previews.find((p) => p.type === 'notices')!;
    expect(notPreview.counts).toEqual({ new: 2, update: 0, unchanged: 0, error: 1 });
    expect(notPreview.rows.find((r) => r.key === 'NOT-BAD-REF')?.status).toBe('error');

    const sessionRowOverride = buildCsvImportSession(
      files,
      { languages: ['en'], timezone: 'Asia/Kolkata' },
      { locations: existingLocations },
      {
        policyByType: { locations: 'skip' },
        rowOverridesByType: { locations: { 'LOC-CHANGED': 'update' } },
      },
    );
    expect(
      sessionRowOverride.previews
        .find((p) => p.type === 'locations')
        ?.rows.find((r) => r.key === 'LOC-CHANGED')?.action,
    ).toBe('update');
  });
});
