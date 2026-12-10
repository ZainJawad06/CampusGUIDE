import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { DraftContentType } from '../../src/data/adminService';
import type { DraftRecordWrapper } from '../../src/data/firestoreAdminService';
import {
  CSV_FILE_TYPES,
  buildCsvImportSession,
  buildLanguageReviewCsv,
  detectUploadedCsvFile,
  serializeDatasetToCsvTexts,
  type CsvFileType,
  type DatasetJsonInput,
} from '../../src/lib/csv';

const DEMO_DIR = path.resolve(__dirname, '../../public/data/demo');

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
}

describe('CSV Export & Re-import Unchanged Verification (3B-3)', () => {
  const demoConfig = readJson<{
    languages: Array<'en' | 'kn' | 'hi' | 'ta' | 'te'>;
    timezone: string;
  }>(path.join(DEMO_DIR, 'config.json'));

  const demoJson: DatasetJsonInput = {
    locations: readJson(path.join(DEMO_DIR, 'locations.json')),
    journeys: readJson(path.join(DEMO_DIR, 'journeys.json')),
    situations: readJson(path.join(DEMO_DIR, 'situations.json')),
    ambiguity: readJson(path.join(DEMO_DIR, 'ambiguity.json')),
    notices: readJson(path.join(DEMO_DIR, 'notices.json')),
    emergency: readJson(path.join(DEMO_DIR, 'emergency.json')),
    overrides: readJson(path.join(DEMO_DIR, 'overrides.json')),
  };

  it('re-importing exported CSV files yields 100% unchanged rows against existing drafts', () => {
    const exported = serializeDatasetToCsvTexts(demoJson, {
      timeZone: demoConfig.timezone,
      includeBom: true,
    });

    const existingDrafts: Partial<Record<DraftContentType, DraftRecordWrapper[]>> = {
      locations: demoJson.locations.map((loc) => ({
        docId: loc.id,
        deleted: Boolean(loc.deleted),
        data: loc as unknown as Record<string, unknown>,
      })),
      journeys: demoJson.journeys.map((j) => ({
        docId: j.role,
        deleted: false,
        data: j as unknown as Record<string, unknown>,
      })),
      situations: demoJson.situations.map((s) => ({
        docId: s.id,
        deleted: false,
        data: s as unknown as Record<string, unknown>,
      })),
      ambiguity: demoJson.ambiguity.map((a) => ({
        docId: a.id,
        deleted: false,
        data: a as unknown as Record<string, unknown>,
      })),
      notices: demoJson.notices.map((n) => ({
        docId: n.id,
        deleted: false,
        data: n as unknown as Record<string, unknown>,
      })),
      emergency: demoJson.emergency.map((e) => ({
        docId: e.id,
        deleted: false,
        data: e as unknown as Record<string, unknown>,
      })),
      overrides: demoJson.overrides.map((o) => ({
        docId: o.id,
        deleted: false,
        data: o as unknown as Record<string, unknown>,
      })),
    };

    const files = (CSV_FILE_TYPES as readonly CsvFileType[]).map((ft, idx) =>
      detectUploadedCsvFile(
        `exp-${idx}`,
        `${ft}.csv`,
        Buffer.byteLength(exported[ft]),
        exported[ft],
        false,
      ),
    );

    const session = buildCsvImportSession(files, demoConfig, existingDrafts);
    expect(session.pairingErrors).toEqual([]);
    expect(session.totalFileErrors).toBe(0);
    expect(session.totalRowErrors).toBe(0);

    for (const preview of session.previews) {
      expect(preview.counts.new, `${preview.type} new`).toBe(0);
      expect(preview.counts.update, `${preview.type} update`).toBe(0);
      expect(preview.counts.error, `${preview.type} error`).toBe(0);
      expect(preview.counts.unchanged, `${preview.type} unchanged`).toBeGreaterThan(0);
    }
  });

  it('builds a native-speaker language review CSV with UTF-8 BOM', () => {
    const csv = buildLanguageReviewCsv(demoJson.locations, 'ta');
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain(
      'locationId,category,field,english,current_ta,suggested_ta,reviewer_name,notes',
    );
    expect(csv).toContain('HOSTEL-OFFICE');
  });
});
