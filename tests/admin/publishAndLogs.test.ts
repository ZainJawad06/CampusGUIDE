// @vitest-environment node
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { validateDataDirectory } from '../../scripts/validate-data';
import { aggregateSearchLogs } from '../../src/features/admin/searchLogUtils';
import { buildSnapshotZipBytes } from '../../src/features/admin/snapshotZip';

describe('search log aggregation and snapshot zip export', () => {
  it('groups identical normalized search queries and sums counts', () => {
    const grouped = aggregateSearchLogs([
      {
        docId: '1',
        query: '  Xerox   Shop ',
        lang: 'en',
        createdAt: '2026-12-08T10:00:00Z',
        count: 1,
      },
      { docId: '2', query: 'xerox shop', lang: 'en', createdAt: '2026-12-09T11:00:00Z', count: 1 },
      { docId: '3', query: 'bus stop', lang: 'en', createdAt: '2026-12-09T09:00:00Z', count: 1 },
    ]);

    expect(grouped).toHaveLength(2);
    expect(grouped[0]).toMatchObject({
      normalizedQuery: 'xerox shop',
      count: 2,
      lastSeen: '2026-12-09T11:00:00Z',
      docIds: ['1', '2'],
    });
  });

  it('builds a valid dataset snapshot zip that passes validate:data', async () => {
    const demoDir = path.resolve(process.cwd(), 'public', 'data', 'demo');
    const files: Record<string, unknown> = {};
    for (const name of [
      'config.json',
      'locations.json',
      'journeys.json',
      'situations.json',
      'ambiguity.json',
      'notices.json',
      'emergency.json',
      'overrides.json',
    ]) {
      files[name] = JSON.parse(await fs.readFile(path.join(demoDir, name), 'utf-8')) as unknown;
    }

    const zipBytes = buildSnapshotZipBytes('demo', files);
    const unzipped = unzipSync(zipBytes);
    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'cg-zip-snapshot-'));
    try {
      await fs.writeFile(
        path.join(tmpRoot, 'datasets.json'),
        JSON.stringify([{ id: 'demo', status: 'active', isDemo: true }]),
      );
      for (const [relPath, bytes] of Object.entries(unzipped)) {
        const dest = path.join(tmpRoot, relPath);
        await fs.mkdir(path.dirname(dest), { recursive: true });
        await fs.writeFile(dest, bytes);
      }
      const report = await validateDataDirectory(tmpRoot);
      expect(report.ok).toBe(true);
    } finally {
      await fs.rm(tmpRoot, { recursive: true, force: true });
    }
  });
});
