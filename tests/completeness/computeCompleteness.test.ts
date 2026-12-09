import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type {
  DatasetConfig,
  EmergencyContact,
  Journey,
  Location,
  Override,
  Situation,
} from '../../src/data/types';
import { computeCompleteness } from '../../src/lib/completeness/computeCompleteness';

const DEMO_DIR = path.resolve(__dirname, '../../public/data/demo');

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
}

describe('computeCompleteness (3B-4)', () => {
  it('returns low completeness and structured issues with filtered links on empty dataset', () => {
    const res = computeCompleteness({
      datasetId: 'my-college',
      config: {
        id: 'my-college',
        name: { en: '' },
        isDemo: false,
        status: 'draft',
        languages: ['en', 'ta'],
        defaultLanguage: 'en',
        timezone: 'Asia/Kolkata',
        supervisor: { name: '', role: 'Lead', email: '', phone: '' },
        qrBaseUrl: 'https://example.invalid/c/my-college/l/',
      },
      locations: [],
      emergency: [],
      overrides: [],
      journeys: [],
      situations: [],
    });

    expect(res.percent).toBeLessThan(20);
    expect(res.issues.some((i) => i.message.includes('College and supervisor'))).toBe(true);
    expect(res.issues.some((i) => i.message.includes('qrBaseUrl is still placeholder'))).toBe(true);
    expect(res.issues.some((i) => i.message.includes('No locations added yet'))).toBe(true);
    expect(res.issues.some((i) => i.message === 'Role applicant has no checklist')).toBe(true);
  });

  it('flags exact missing language names, missing timings, and links to filtered locations list', () => {
    const baseLoc: Location = {
      id: 'LOC-1',
      category: 'academic',
      name: { en: 'Main Block' }, // Missing Tamil
      altNames: {},
      whereText: { en: 'Center', ta: '' }, // Missing Tamil
      tags: [],
      timings: { weekly: { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] } },
      open24x7: false,
      contacts: [],
      documents: [],
      nearbyIds: [],
      reviewedBy: {},
      updatedAt: '2026-12-08T00:00:00.000Z',
      deleted: false,
    };

    const res = computeCompleteness({
      datasetId: 'test-ds',
      config: {
        id: 'test-ds',
        name: { en: 'Test College', ta: 'டெஸ்ட்' },
        isDemo: false,
        status: 'draft',
        languages: ['en', 'ta'],
        defaultLanguage: 'en',
        timezone: 'Asia/Kolkata',
        supervisor: {
          name: 'Admin',
          role: 'Supervisor',
          email: 'admin@college.edu',
          phone: '+91 80000 00001',
        },
        qrBaseUrl: 'https://guide.college.edu/c/test-ds/l/',
      },
      locations: [baseLoc],
      emergency: [{ id: 'E1', label: { en: 'Sec' }, phone: '100', order: 1, icon: 'shield' }],
      overrides: [],
      journeys: [
        { role: 'student', title: { en: 'Student' }, steps: [{ order: 1, locationId: 'LOC-1' }] },
      ],
      situations: [],
      skippedSteps: { overrides: true, situations: true },
    });

    expect(res.percent).toBeGreaterThan(20);
    expect(res.percent).toBeLessThan(100);
    expect(res.issues).toContainEqual(
      expect.objectContaining({
        message: '1 locations have no Tamil name',
        link: '/admin/d/test-ds/locations?filter=missing-name-ta',
        count: 1,
      }),
    );
    expect(res.issues).toContainEqual(
      expect.objectContaining({
        message: '1 locations have no timings',
        link: '/admin/d/test-ds/locations?filter=missing-timings',
        count: 1,
      }),
    );
    expect(res.issues.some((i) => i.message === 'Role applicant has no checklist')).toBe(true);
  });

  it('reaches 100% when all sections are filled with real qrBaseUrl', () => {
    const config = readJson<DatasetConfig>(path.join(DEMO_DIR, 'config.json'));
    const locations = readJson<Location[]>(path.join(DEMO_DIR, 'locations.json')).map((loc) => ({
      ...loc,
      name: { ...loc.name, kn: 'k', hi: 'h', ta: 't', te: 'e' },
      whereText: { ...loc.whereText, kn: 'k', hi: 'h', ta: 't', te: 'e' },
      open24x7: true,
    }));
    const emergency = readJson<EmergencyContact[]>(path.join(DEMO_DIR, 'emergency.json'));
    const overrides = readJson<Override[]>(path.join(DEMO_DIR, 'overrides.json'));
    const journeys = readJson<Journey[]>(path.join(DEMO_DIR, 'journeys.json'));
    const situations = readJson<Situation[]>(path.join(DEMO_DIR, 'situations.json'));

    const res = computeCompleteness({
      datasetId: 'demo',
      config: { ...config, qrBaseUrl: 'https://campusguide.example.edu/c/demo/l/' },
      locations,
      emergency,
      overrides,
      journeys,
      situations,
    });

    expect(res.percent).toBe(100);
    expect(res.issues).toEqual([]);
  });

  it('reaches 100% when optional steps (overrides, journeys, situations) are marked skipped', () => {
    const res = computeCompleteness({
      datasetId: 'tiny',
      config: {
        id: 'tiny',
        name: { en: 'Tiny College' },
        isDemo: false,
        status: 'active',
        languages: ['en'],
        defaultLanguage: 'en',
        timezone: 'Asia/Kolkata',
        supervisor: {
          name: 'Sup',
          role: 'Lead',
          email: 'sup@tiny.edu',
          phone: '+91 90000 00001',
        },
        qrBaseUrl: 'https://tiny.edu/c/tiny/l/',
      },
      locations: [
        {
          id: 'GATE-1',
          category: 'gate',
          name: { en: 'Gate 1' },
          altNames: {},
          whereText: { en: 'Front' },
          tags: [],
          timings: { weekly: { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] } },
          open24x7: true,
          contacts: [],
          documents: [],
          nearbyIds: [],
          reviewedBy: {},
          updatedAt: '2026-12-08T00:00:00.000Z',
          deleted: false,
        },
      ],
      emergency: [{ id: 'E1', label: { en: 'Sec' }, phone: '100', order: 1, icon: 'shield' }],
      overrides: [],
      journeys: [],
      situations: [],
      skippedSteps: { overrides: true, journeys: true, situations: true },
    });

    expect(res.percent).toBe(100);
    expect(res.issues).toEqual([]);
  });
});
