import fs from 'node:fs/promises';
import path from 'node:path';
import { createMockDataService } from '../src/data/mockAdapter';
import type { DataService } from '../src/data/dataService';

export function createFsBackedMockDataService(
  dataRoot = path.resolve(process.cwd(), 'public', 'data'),
): DataService {
  const fetchFn: typeof fetch = async (input) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const relative = url.replace(/^\/?data\/?/, '');
    const filePath = path.join(dataRoot, relative);
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      return new Response(content, {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch {
      return new Response('Not Found', { status: 404, statusText: 'Not Found' });
    }
  };

  return createMockDataService({ baseUrl: '/data', fetchFn });
}
