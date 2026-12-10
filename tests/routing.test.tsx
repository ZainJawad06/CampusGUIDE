import { render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppProviders } from '../src/app/providers';
import { createAppRoutes } from '../src/app/router';
import { createFsBackedMockDataService } from './testUtils';

function renderAtRoute(path: string) {
  const router = createMemoryRouter(createAppRoutes(), {
    initialEntries: [path],
  });
  return render(
    <AppProviders dataService={createFsBackedMockDataService()}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
}

describe('routing and dataset isolation', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders different names for GATE-MAIN across demo and sample-college datasets', async () => {
    const demoRender = renderAtRoute('/c/demo/l/GATE-MAIN');
    expect(await screen.findByRole('heading', { name: 'Demo Main Gate' })).toBeInTheDocument();
    demoRender.unmount();

    renderAtRoute('/c/sample-college/l/GATE-MAIN');
    expect(
      await screen.findByRole('heading', { name: 'Sample College North Arch Gate' }),
    ).toBeInTheDocument();
  });

  it('normalises lowercase locationId to uppercase', async () => {
    renderAtRoute('/c/demo/l/gate-main');
    expect(await screen.findByRole('heading', { name: 'Demo Main Gate' })).toBeInTheDocument();
  });

  it('shows friendly not-found view for unknown dataset', async () => {
    renderAtRoute('/c/unknown-campus');
    expect(
      await screen.findByRole('heading', { name: 'Campus dataset not found' }),
    ).toBeInTheDocument();
  });

  it('shows friendly not-found view for unknown location', async () => {
    renderAtRoute('/c/demo/l/UNKNOWN-PLACE');
    expect(await screen.findByRole('heading', { name: 'Location not found' })).toBeInTheDocument();
  });

  it('redirects top-level /l/:locationId and supports /c/:datasetId/more', async () => {
    const first = renderAtRoute('/l/LIB-MAIN');
    expect(await screen.findByRole('heading', { name: 'Central Library' })).toBeInTheDocument();
    first.unmount();

    renderAtRoute('/c/demo/more');
    expect(await screen.findByRole('heading', { name: 'more' })).toBeInTheDocument();
  });
});
