import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateDataDirectory } from '../scripts/validate-data';

describe('validate:data script', () => {
  it('passes for bundled public/data datasets', async () => {
    const publicDataRoot = path.resolve(process.cwd(), 'public', 'data');
    const summary = await validateDataDirectory(publicDataRoot);
    expect(summary.ok).toBe(true);
  });

  it('catches a broken cross reference in a dataset fixture', async () => {
    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'cg-validate-fixture-'));
    try {
      const dsDir = path.join(tmpRoot, 'broken-campus');
      await fs.mkdir(dsDir, { recursive: true });

      await fs.writeFile(
        path.join(tmpRoot, 'datasets.json'),
        JSON.stringify([{ id: 'broken-campus', status: 'active', isDemo: false }]),
      );

      await fs.writeFile(
        path.join(dsDir, 'config.json'),
        JSON.stringify({
          id: 'broken-campus',
          name: { en: 'Broken Campus' },
          isDemo: false,
          status: 'active',
          languages: ['en'],
          defaultLanguage: 'en',
          timezone: 'Asia/Kolkata',
          supervisor: {
            name: 'Admin',
            role: 'Lead',
            email: 'admin@example.invalid',
            phone: '+91-00000-00000',
          },
          qrBaseUrl: 'https://campusguide.example.invalid/c/broken-campus/l/',
        }),
      );

      await fs.writeFile(
        path.join(dsDir, 'locations.json'),
        JSON.stringify([
          {
            id: 'GATE-MAIN',
            category: 'gate',
            name: { en: 'Main Gate' },
            altNames: {},
            whereText: { en: 'Front road' },
            tags: ['gate'],
            timings: {
              weekly: {
                mon: [['08:00', '18:00']],
                tue: [['08:00', '18:00']],
                wed: [['08:00', '18:00']],
                thu: [['08:00', '18:00']],
                fri: [['08:00', '18:00']],
                sat: [],
                sun: [],
              },
            },
            open24x7: false,
            contacts: [],
            documents: [],
            nearbyIds: ['NON-EXISTENT-LOC'],
            reviewedBy: { en: 'Security' },
            updatedAt: '2026-01-10T10:00:00.000Z',
            deleted: false,
          },
        ]),
      );

      await fs.writeFile(path.join(dsDir, 'journeys.json'), '[]');
      await fs.writeFile(path.join(dsDir, 'situations.json'), '[]');
      await fs.writeFile(path.join(dsDir, 'ambiguity.json'), '[]');
      await fs.writeFile(path.join(dsDir, 'notices.json'), '[]');
      await fs.writeFile(path.join(dsDir, 'emergency.json'), '[]');
      await fs.writeFile(path.join(dsDir, 'overrides.json'), '[]');

      const summary = await validateDataDirectory(tmpRoot);
      expect(summary.ok).toBe(false);
      expect(summary.datasets[0]?.crossRefErrors.some((e) => e.includes('NON-EXISTENT-LOC'))).toBe(
        true,
      );
    } finally {
      await fs.rm(tmpRoot, { recursive: true, force: true });
    }
  });

  it('fails in --strict mode when public/data still contains TODO-VERIFY or placeholder emergency phones', async () => {
    const publicDataRoot = path.resolve(process.cwd(), 'public', 'data');
    const summary = await validateDataDirectory(publicDataRoot, { strict: true });
    expect(summary.ok).toBe(false);
    const demoErrors = summary.datasets.find((d) => d.datasetId === 'demo')?.crossRefErrors ?? [];
    expect(demoErrors.some((e) => e.includes('EMG-SECURITY') && e.includes('placeholder'))).toBe(
      true,
    );
    expect(demoErrors.some((e) => e.includes('TODO-VERIFY'))).toBe(true);
  });
});
