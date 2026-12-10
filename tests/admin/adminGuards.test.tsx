import { render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppProviders } from '../../src/app/providers';
import { createAppRoutes } from '../../src/app/router';
import type { AdminUser } from '../../src/data/types';
import { createFsBackedMockDataService } from '../testUtils';

const demoEditor: AdminUser = {
  uid: 'editor-1',
  name: 'Demo Editor',
  email: 'editor@example.invalid',
  role: 'editor',
  datasetIds: ['demo'],
  active: true,
};

const demoSupervisor: AdminUser = {
  uid: 'sup-1',
  name: 'Demo Supervisor',
  email: 'sup@example.invalid',
  role: 'supervisor',
  datasetIds: ['demo'],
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

describe('scoped admin route guards and role navigation', () => {
  it('hides Publish and Members from Editor and denies direct access to Members and Platform pages', async () => {
    const view1 = renderAdminAt('/admin/d/demo', demoEditor);
    expect(
      await screen.findByRole('heading', { name: 'Dashboard — demo' }, { timeout: 4000 }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Publish' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Members' })).not.toBeInTheDocument();
    view1.unmount();

    const view2 = renderAdminAt('/admin/d/demo/members', demoEditor);
    expect(await screen.findByRole('heading', { name: 'Access Denied' })).toBeInTheDocument();
    view2.unmount();

    renderAdminAt('/admin/platform/datasets', demoEditor);
    expect(await screen.findByRole('heading', { name: 'Access Denied' })).toBeInTheDocument();
  });

  it('shows Publish and Members links to Supervisor', async () => {
    renderAdminAt('/admin/d/demo', demoSupervisor);
    expect(
      await screen.findByRole('heading', { name: 'Dashboard — demo' }, { timeout: 4000 }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Publish' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'Members' }).length).toBeGreaterThan(0);
  });
});
