import { fireEvent, render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../../src/app/providers';
import { createAppRoutes } from '../../src/app/router';
import { AppErrorBoundary } from '../../src/components/AppErrorBoundary';
import { searchCampus } from '../../src/lib/search';
import { createFsBackedMockDataService } from '../testUtils';

function ThrowingWidget({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error('Simulated render crash');
  }
  return <p>Recovered child widget</p>;
}

describe('WP8 error boundaries and resilience', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('catches render failures with a friendly Paper & Ink fallback and direct emergency link', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(
      <AppErrorBoundary datasetId="demo" variant="full">
        <ThrowingWidget shouldThrow />
      </AppErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(
      screen.getByText(/Something went wrong — your emergency numbers are still available/i),
    ).toBeInTheDocument();
    const emergencyLink = screen.getByRole('link', { name: /Open emergency numbers/i });
    expect(emergencyLink).toHaveAttribute('href', '/c/demo/emergency');

    rerender(
      <AppErrorBoundary datasetId="demo" variant="full">
        <ThrowingWidget shouldThrow={false} />
      </AppErrorBoundary>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Try again/i }));
    expect(screen.getByText('Recovered child widget')).toBeInTheDocument();
    consoleSpy.mockRestore();
  });

  it('shows 404 screen for unknown routes and friendly not-found for unknown locations', async () => {
    const router404 = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/does-not-exist-anywhere'],
    });
    const view1 = render(
      <AppProviders dataService={createFsBackedMockDataService()}>
        <RouterProvider router={router404} />
      </AppProviders>,
    );
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    view1.unmount();

    const routerUnknownLoc = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/c/demo/l/UNKNOWN-LOC-999'],
    });
    render(
      <AppProviders dataService={createFsBackedMockDataService()}>
        <RouterProvider router={routerUnknownLoc} />
      </AppProviders>,
    );
    expect(await screen.findByRole('heading', { name: 'Location not found' })).toBeInTheDocument();
  });

  it('keeps working without uncaught errors when localStorage is blocked (private mode)', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });

    const router = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/c/demo'],
    });
    render(
      <AppProviders dataService={createFsBackedMockDataService()}>
        <RouterProvider router={router} />
      </AppProviders>,
    );

    expect(
      await screen.findByRole('heading', { level: 1 }, { timeout: 4000 }),
    ).toBeInTheDocument();
  });

  it('does not crash search when optional translations or altNames/roman lists are missing', async () => {
    const base = await createFsBackedMockDataService().getDataset('demo');
    expect(base).not.toBeNull();
    if (!base) return;

    const stripped = {
      ...base,
      locations: base.locations.map((loc, idx) =>
        idx === 0
          ? {
              ...loc,
              name: { en: loc.name.en },
              altNames: {},
              tags: [],
            }
          : loc,
      ),
    };
    const res = searchCampus(stripped.locations[0]!.name.en, stripped);
    expect(res.outcome).toBe('single');
  });
});
