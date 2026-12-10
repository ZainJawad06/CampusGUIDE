import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../../src/app/providers';
import { createAppRoutes } from '../../src/app/router';
import type { DataService } from '../../src/data/dataService';
import { createFsBackedMockDataService } from '../testUtils';

describe('WP5 offline emergency panel and PWA install prompt', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders emergency numbers immediately offline even if DataService never resolves', async () => {
    const hangingService: DataService = {
      listDatasets: () => Promise.resolve([]),
      getDataset: () => new Promise(() => {}),
      subscribeDataset: () => () => {},
      submitFeedback: () => Promise.resolve(),
      logSearch: () => Promise.resolve(),
    };

    const router = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/c/demo/emergency'],
    });

    render(
      <AppProviders dataService={hangingService}>
        <RouterProvider router={router} />
      </AppProviders>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Campus Security Control Room' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Call \+91 00000 00901/i })).toHaveAttribute(
      'href',
      'tel:+910000000901',
    );
  });

  it('shows custom PWA install banner on beforeinstallprompt and persists dismissal', async () => {
    window.localStorage.setItem('cg.lang', 'en');
    window.localStorage.setItem('cg.langPrompted', '1');
    const user = userEvent.setup();
    const router = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/c/demo'],
    });

    render(
      <AppProviders dataService={createFsBackedMockDataService()}>
        <RouterProvider router={router} />
      </AppProviders>,
    );

    await screen.findByRole('heading', { name: 'where do you need to go?' });

    const installEvent = new Event('beforeinstallprompt') as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
    };
    installEvent.prompt = vi.fn(async () => {});
    installEvent.userChoice = Promise.resolve({ outcome: 'dismissed' });
    act(() => {
      window.dispatchEvent(installEvent);
    });

    expect(await screen.findByText('Save for offline campus use')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));

    expect(screen.queryByText('Save for offline campus use')).not.toBeInTheDocument();
    expect(window.localStorage.getItem('cg.pwaInstallDismissed')).toBe('1');
  });
});
