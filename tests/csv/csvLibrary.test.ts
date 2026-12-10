import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CSV_FILE_SPECS,
  CSV_FILE_TYPES,
  MOJIBAKE_WARNING,
  UTF8_BOM,
  decodeCsvBytes,
  detectCsvFileType,
  formatTimingCell,
  mapDatasetCsvsToRecords,
  mapLocationsCsv,
  mapNoticesCsv,
  mapOverridesCsv,
  parseCsvText,
  parseTimingCell,
  serializeCsvRows,
  serializeDatasetToCsvTexts,
  validateCsvFileSize,
  type CsvFileType,
  type DatasetJsonInput,
} from '../../src/lib/csv';

const REPO_ROOT = path.resolve(__dirname, '../..');
const DEMO_DIR = path.join(REPO_ROOT, 'public/data/demo');
const DEMO_CSV_DIR = path.join(DEMO_DIR, 'csv');
const TEMPLATES_DIR = path.join(REPO_ROOT, 'public/data/templates');

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
}

describe('CSV Library — Templates & Timing Grammar', () => {
  it('column definitions exactly match headers of every template CSV', () => {
    for (const fileType of CSV_FILE_TYPES) {
      const spec = CSV_FILE_SPECS[fileType];
      const templatePath = path.join(TEMPLATES_DIR, spec.templateFilename);
      const raw = fs.readFileSync(templatePath, 'utf8');
      const firstLine = raw.replace(/^\uFEFF/, '').split(/\r?\n/)[0] ?? '';
      const headerCols = firstLine.split(',');
      expect(headerCols, `${spec.templateFilename} headers mismatch`).toEqual([...spec.columns]);
    }
  });

  it('auto-detects all 9 CSV file types from template headers', () => {
    for (const fileType of CSV_FILE_TYPES) {
      const spec = CSV_FILE_SPECS[fileType];
      expect(detectCsvFileType(spec.columns)).toBe(fileType);
    }
  });

  it.each([
    { cell: '', intervals: [], errs: 0, warns: 0, formatted: '' },
    { cell: 'closed', intervals: [], errs: 0, warns: 0, formatted: '' },
    { cell: 'CLOSED', intervals: [], errs: 0, warns: 0, formatted: '' },
    { cell: '24h', intervals: [['00:00', '23:59']], errs: 0, warns: 0, formatted: '24h' },
    {
      cell: '9:00-17:00',
      intervals: [['09:00', '17:00']],
      errs: 0,
      warns: 0,
      formatted: '09:00-17:00',
    },
    {
      cell: '09:00:00-13:00;14:00-17:30',
      intervals: [
        ['09:00', '13:00'],
        ['14:00', '17:30'],
      ],
      errs: 0,
      warns: 0,
      formatted: '09:00-13:00;14:00-17:30',
    },
    {
      cell: '20:00-02:00',
      intervals: [['20:00', '02:00']],
      errs: 0,
      warns: 0,
      formatted: '20:00-02:00',
    },
    {
      cell: '17:00-08:00',
      intervals: [['17:00', '08:00']],
      errs: 0,
      warns: 1, // <= 16h outside late-night triggers verification warning
      formatted: '17:00-08:00',
    },
    {
      cell: '17:00-09:00',
      intervals: [['17:00', '09:00']],
      errs: 1,
      warns: 0,
      formatted: '17:00-09:00',
    },
    {
      cell: '09:00-09:00',
      intervals: [['09:00', '09:00']],
      errs: 1,
      warns: 0,
      formatted: '09:00-09:00',
    },
    {
      cell: '09:00-13:00;12:30-17:00',
      intervals: [
        ['09:00', '13:00'],
        ['12:30', '17:00'],
      ],
      errs: 1,
      warns: 0,
      formatted: '09:00-13:00;12:30-17:00',
    },
  ])('timing grammar: "$cell"', ({ cell, intervals, errs, warns, formatted }) => {
    const res = parseTimingCell(cell);
    expect(res.intervals).toEqual(intervals);
    expect(res.errors.length).toBe(errs);
    expect(res.warnings.length).toBe(warns);
    expect(formatTimingCell(res.intervals)).toBe(formatted);
  });
});

function stripEmptyOptionalStrings<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripEmptyOptionalStrings(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v === '' || v === undefined) continue;
      out[k] = stripEmptyOptionalStrings(v);
    }
    return out as T;
  }
  return value;
}

describe('CSV Library — Demo Dataset Round-Trip', () => {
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

  const demoCsvTexts = Object.fromEntries(
    CSV_FILE_TYPES.map((ft) => [ft, fs.readFileSync(path.join(DEMO_CSV_DIR, `${ft}.csv`), 'utf8')]),
  ) as Record<CsvFileType, string>;

  it('parses every demo CSV into records matching demo/*.json deeply (normalizing explicit empty strings & JSON-only updatedAt)', () => {
    const parsed = mapDatasetCsvsToRecords(demoCsvTexts, {
      enabledLanguages: demoConfig.languages,
      timeZone: demoConfig.timezone,
      defaultUpdatedAt: '2026-12-08T00:00:00.000Z',
    });

    expect(parsed.errors).toEqual([]);
    // HOSTEL-OFFICE.description.ta is "" in demo/locations.json (documented in ROUNDTRIP_REPORT.md)
    expect(parsed.data.locations).toEqual(stripEmptyOptionalStrings(demoJson.locations));
    expect(parsed.data.journeys).toEqual(demoJson.journeys);
    expect(parsed.data.situations).toEqual(demoJson.situations);
    expect(parsed.data.ambiguity).toEqual(demoJson.ambiguity);
    expect(parsed.data.notices).toEqual(demoJson.notices);
    expect(parsed.data.emergency).toEqual(demoJson.emergency);
    expect(parsed.data.overrides).toEqual(demoJson.overrides);
  });

  it('serializes demo/*.json back to CSV text matching public/data/demo/csv/*.csv', () => {
    const serialized = serializeDatasetToCsvTexts(demoJson, {
      timeZone: demoConfig.timezone,
      includeBom: true,
    });

    for (const ft of CSV_FILE_TYPES) {
      const actualNorm = serialized[ft].replace(/\r\n/g, '\n');
      const expectedNorm = demoCsvTexts[ft].replace(/\r\n/g, '\n');
      expect(actualNorm, `${ft}.csv round-trip text mismatch`).toBe(expectedNorm);
    }
  });
});

describe('CSV Library — Error & Excel Damage Catalogue', () => {
  it('flags missing BOM warning, mojibake/U+FFFD error, and file/row limits', () => {
    const noBom = parseCsvText('id,role,title_en\nstudent,student,Student', {
      filename: 'journeys.csv',
    });
    expect(noBom.warnings.some((w) => w.includes('missing UTF-8 BOM'))).toBe(true);

    const mojibake = parseCsvText(`${UTF8_BOM}id,role,title_en\nstudent,student,à²•à²¨à³`, {
      filename: 'journeys.csv',
    });
    expect(mojibake.parseErrors).toContain(MOJIBAKE_WARNING);

    const invalidBytes = decodeCsvBytes(new Uint8Array([0xff, 0xfe, 0x41]));
    expect(invalidBytes.invalidUtf8).toBe(true);

    expect(validateCsvFileSize(6 * 1024 * 1024, 'huge.csv')).toContain('exceeds the 5 MB');

    const emptyData = parseCsvText(`${UTF8_BOM}id,role,title_en\n`, {
      filename: 'journeys.csv',
    });
    expect(emptyData.parseErrors).toContain('journeys.csv contains 0 data rows');
  });

  it('reports row-numbered errors for closing time before opening time (row 14), Excel dates, scientific notation phones, pipes, and alignment mismatches', () => {
    const makeLocRow = (overrides: Record<string, string>) => ({
      id: 'LOC-1',
      category: 'academic',
      deleted: 'FALSE',
      name_en: 'Block 1',
      description_en: 'Desc',
      whereText_en: 'Where 1',
      tags: 'tag',
      open24x7: 'FALSE',
      timings_mon: '09:00-17:00',
      contacts_label_en: 'Desk',
      contacts_phone: '+91 00000 00001',
      documents_en: 'Doc',
      ...overrides,
    });

    const rowObjects: Record<string, string>[] = [];
    for (let i = 2; i <= 13; i += 1) {
      rowObjects.push(
        makeLocRow({ id: `LOC-${i}`, name_en: `Block ${i}`, whereText_en: `Where ${i}` }),
      );
    }
    // Row 14: closing time before opening time (17:00-09:00 >= 16h span)
    rowObjects.push(makeLocRow({ id: 'LOC-14', timings_mon: '17:00-09:00' }));
    // Row 15: literal pipe inside quoted scalar + contacts_label_en/phone mismatch + scientific notation phone + TODO-VERIFY
    rowObjects.push(
      makeLocRow({
        id: 'LOC-15',
        name_en: 'Block | Pipe',
        whereText_en: 'Where TODO-VERIFY',
        contacts_label_en: 'Desk A|Desk B',
        contacts_phone: '9.18E+11',
      }),
    );
    // Row 16: duplicate ID + invalid boolean + unknown category + missing required English name
    rowObjects.push(
      makeLocRow({
        id: 'LOC-2',
        category: 'badcat',
        deleted: 'maybe',
        name_en: '',
        timings_mon: '09:00-09:00',
      }),
    );

    const csv = serializeCsvRows('locations', rowObjects);
    const res = mapLocationsCsv(csv, { enabledLanguages: ['en'] });

    const errorMsgs = res.issues.filter((i) => i.severity === 'error').map((i) => i.message);
    const warnMsgs = res.issues.filter((i) => i.severity === 'warning').map((i) => i.message);

    expect(
      errorMsgs.some(
        (m) => m.includes('row 14:') && m.includes('closing time before opening time'),
      ),
    ).toBe(true);
    expect(errorMsgs.some((m) => m.includes('row 15:') && m.includes('literal pipe "|"'))).toBe(
      true,
    );
    expect(
      errorMsgs.some(
        (m) =>
          m.includes('row 15:') &&
          m.includes('contacts_label_en has 2 items but contacts_phone has 1'),
      ),
    ).toBe(true);
    expect(errorMsgs.some((m) => m.includes('row 16:') && m.includes('duplicate id "LOC-2"'))).toBe(
      true,
    );
    expect(
      errorMsgs.some((m) => m.includes('row 16:') && m.includes('unknown category "badcat"')),
    ).toBe(true);
    expect(
      errorMsgs.some((m) => m.includes('row 16:') && m.includes('invalid boolean "maybe"')),
    ).toBe(true);
    expect(
      errorMsgs.some(
        (m) => m.includes('row 16:') && m.includes('missing required English text in name_en'),
      ),
    ).toBe(true);

    expect(warnMsgs.some((m) => m.includes('row 15:') && m.includes('scientific notation'))).toBe(
      true,
    );
    expect(warnMsgs.some((m) => m.includes('row 15:') && m.includes('TODO-VERIFY'))).toBe(true);
  });

  it('rejects non-ISO dates in overrides, endAt <= startAt in notices, and warns on unknown/disabled columns', () => {
    const ovCsv = serializeCsvRows('overrides', [
      {
        id: 'OVR-1',
        date: '08/12/2026',
        scope: 'all',
        type: 'closed',
        hours: '09:00-12:00',
        reason_en: 'Holiday',
      },
    ]);
    const ovRes = mapOverridesCsv(ovCsv, { enabledLanguages: ['en'] });
    const ovErrors = ovRes.issues.filter((i) => i.severity === 'error').map((i) => i.message);
    expect(ovErrors.some((m) => m.includes('invalid date "08/12/2026"'))).toBe(true);
    expect(
      ovErrors.some((m) => m.includes('hours must be empty when override type is "closed"')),
    ).toBe(true);
    expect(
      ovRes.issues.some(
        (i) => i.severity === 'warning' && i.message.includes('not enabled in this dataset'),
      ),
    ).toBe(true);

    const notCsv = `${UTF8_BOM}id,text_en,startAt,endAt,severity,locationId,extra_col\r\nN1,Test,2026-12-08 17:00,2026-12-08 09:00,info,,foo\r\n`;
    const notRes = mapNoticesCsv(notCsv, { enabledLanguages: ['en'] });
    expect(
      notRes.issues.some(
        (i) => i.severity === 'error' && i.message.includes('must be after startAt'),
      ),
    ).toBe(true);
    expect(
      notRes.issues.some(
        (i) => i.severity === 'warning' && i.message.includes('unknown column "extra_col" ignored'),
      ),
    ).toBe(true);
  });

  it('detects missing required columns, journey gaps, ambiguity < 2 options, and cross-file broken references', () => {
    const badHeaderLoc = `${UTF8_BOM}id,category,deleted,name_en,open24x7\r\nLOC-1,academic,FALSE,Lab,FALSE\r\n`;
    const badLocRes = mapLocationsCsv(badHeaderLoc, { enabledLanguages: ['en'] });
    expect(badLocRes.fileErrors).toContain(
      'missing required column "whereText_en" in locations.csv',
    );

    const jCsv = serializeCsvRows('journeys', [
      { id: 'student', role: 'student', title_en: 'Student' },
    ]);
    const jsCsv = serializeCsvRows('journey_steps', [
      { journeyId: 'student', order: '1', locationId: 'LOC-1' },
      { journeyId: 'student', order: '3', locationId: 'MISSING-LOC' },
    ]);
    const aCsv = serializeCsvRows('ambiguity', [{ id: 'AMB-1', terms_en: 'lab' }]);
    const aoCsv = serializeCsvRows('ambiguity_options', [
      { ambiguityId: 'AMB-1', order: '1', locationId: 'MISSING-LOC', difference_en: 'First' },
    ]);
    const locCsv = serializeCsvRows('locations', [
      {
        id: 'LOC-1',
        category: 'academic',
        deleted: 'FALSE',
        name_en: 'Lab 1',
        whereText_en: 'Block A',
        open24x7: 'FALSE',
        nearbyIds: 'MISSING-NEARBY',
      },
    ]);

    const res = mapDatasetCsvsToRecords(
      {
        locations: locCsv,
        journeys: jCsv,
        journey_steps: jsCsv,
        ambiguity: aCsv,
        ambiguity_options: aoCsv,
      },
      { enabledLanguages: ['en'] },
    );

    const errTexts = res.errors.map((e) => e.message);
    expect(errTexts.some((e) => e.includes('step order expected 2, got 3'))).toBe(true);
    expect(errTexts.some((e) => e.includes('has only 1 option (at least 2 required)'))).toBe(true);
    expect(errTexts.some((e) => e.includes('nearbyId "MISSING-NEARBY" does not exist'))).toBe(true);
  });
});
