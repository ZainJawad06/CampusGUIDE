import { render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import {
  assertDevFakeAuthAllowed,
  canAccessDataset,
  isDevFakeAuthEnabled,
} from '../src/app/guards';
import { AppProviders } from '../src/app/providers';
import { createAppRoutes } from '../src/app/router';
import type { AdminUser } from '../src/data/types';
import { createFsBackedMockDataService } from './testUtils';

const demoEditor: AdminUser = {
  uid: 'editor-1',
  name: 'Demo Editor',
  email: 'editor@example.invalid',
  role: 'editor',
  datasetIds: ['demo'],
  active: true,
};

const platformOwner: AdminUser = {
  uid: 'owner-1',
  name: 'Platform Owner',
  email: 'owner@example.invalid',
  role: 'owner',
  datasetIds: [],
  active: true,
};

function renderAdminAt(path: string, initialUser: AdminUser) {
  const router = createMemoryRouter(createAppRoutes(), {
    initialEntries: [path],
  });
  return render(
    <AppProviders dataService={createFsBackedMockDataService()} initialUser={initialUser}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
}

describe('admin role, dataset guards, and production fake-auth lock', () => {
  it('disables fake login in production builds even if VITE_DEV_FAKE_AUTH=true', () => {
    expect(isDevFakeAuthEnabled({ PROD: true, VITE_DEV_FAKE_AUTH: 'true' })).toBe(false);
    expect(() => assertDevFakeAuthAllowed({ PROD: true, VITE_DEV_FAKE_AUTH: 'true' })).toThrow();
    expect(isDevFakeAuthEnabled({ PROD: false, VITE_DEV_FAKE_AUTH: 'true' })).toBe(true);
  });

  it('prevents editor scoped to demo from opening /admin/d/sample-college', async () => {
    expect(canAccessDataset(demoEditor, 'demo')).toBe(true);
    expect(canAccessDataset(demoEditor, 'sample-college')).toBe(false);

    renderAdminAt('/admin/d/sample-college', demoEditor);
    expect(await screen.findByRole('heading', { name: 'Access Denied' })).toBeInTheDocument();
  });

  it('allows owner to open /admin/d/sample-college', async () => {
    expect(canAccessDataset(platformOwner, 'sample-college')).toBe(true);

    renderAdminAt('/admin/d/sample-college', platformOwner);
    expect(
      await screen.findByRole('heading', { name: 'Dashboard — sample-college' }),
    ).toBeInTheDocument();
  });
});
