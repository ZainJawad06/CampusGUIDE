import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../../src/app/providers';
import { createAppRoutes } from '../../src/app/router';
import type { DataService } from '../../src/data/dataService';
import type { Feedback, SearchLogEntry } from '../../src/data/types';
import { createFsBackedMockDataService } from '../testUtils';

function createSpyDataService(overrides?: {
  submitFeedback?: (datasetId: string, fb: Feedback) => Promise<void>;
  logSearch?: (datasetId: string, entry: SearchLogEntry) => Promise<void>;
}) {
  const base = createFsBackedMockDataService();
  const submitFeedback = vi.fn(overrides?.submitFeedback ?? (async () => {}));
  const logSearch = vi.fn(overrides?.logSearch ?? (async () => {}));
  const service: DataService = {
    listDatasets: () => base.listDatasets(),
    getDataset: (id) => base.getDataset(id),
    subscribeDataset: (id, onData, onErr) => base.subscribeDataset(id, onData, onErr),
    submitFeedback,
    logSearch,
  };
  return { service, submitFeedback, logSearch };
}

describe('WP3 feedback and zero-result search wiring', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('submits sanitized feedback via dataService, shows personal-details reminder, and enforces 30s throttle', async () => {
    const user = userEvent.setup();
    const { service, submitFeedback } = createSpyDataService();
    const router = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/c/demo/more'],
    });

    render(
      <AppProviders dataService={service}>
        <RouterProvider router={router} />
      </AppProviders>,
    );

    const openBtn = await screen.findByRole('button', { name: 'Send report' });
    await user.click(openBtn);

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Please do not include personal details.')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Wrong timing' }));
    await user.type(
      within(dialog).getByLabelText(/Details/i),
      'Gate closes at 6 PM, call me at +91 98765 43210 or test@college.edu',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Send report' }));

    expect(await screen.findByText('Thank you')).toBeInTheDocument();
    expect(submitFeedback).toHaveBeenCalledTimes(1);
    expect(submitFeedback).toHaveBeenCalledWith(
      'demo',
      expect.objectContaining({
        type: 'wrong_timing',
        lang: 'en',
        status: 'new',
        message: 'Gate closes at 6 PM, call me at or',
      }),
    );

    // Reopen immediately -> client-side 30s throttle blocks second submit
    await user.click(screen.getByRole('button', { name: 'Done' }));
    await user.click(screen.getByRole('button', { name: 'Send report' }));
    const dialog2 = screen.getByRole('dialog');
    await user.type(within(dialog2).getByLabelText(/Details/i), 'Another issue');
    await user.click(within(dialog2).getByRole('button', { name: 'Send report' }));

    expect(
      await within(dialog2).findByText('Please wait 30 seconds before sending another report.'),
    ).toBeInTheDocument();
    expect(submitFeedback).toHaveBeenCalledTimes(1);
  });

  it('shows failure alert when submitFeedback rejects and blocks honeypot submissions', async () => {
    const user = userEvent.setup();
    const { service, submitFeedback } = createSpyDataService({
      submitFeedback: async () => {
        throw new Error('offline');
      },
    });
    const router = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/c/demo/more'],
    });

    render(
      <AppProviders dataService={service}>
        <RouterProvider router={router} />
      </AppProviders>,
    );

    await user.click(await screen.findByRole('button', { name: 'Send report' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Details/i), 'Library hours wrong');
    await user.click(within(dialog).getByRole('button', { name: 'Send report' }));

    expect(
      await within(dialog).findByText(
        'Could not send your report right now. Please try again when online.',
      ),
    ).toBeInTheDocument();

    // Fill honeypot -> silent success without hitting dataService again
    const honeypot = document.querySelector<HTMLInputElement>('input[name="website"]')!;
    await user.type(honeypot, 'https://spam.invalid');
    await user.click(within(dialog).getByRole('button', { name: 'Send report' }));
    expect(await screen.findByText('Thank you')).toBeInTheDocument();
    expect(submitFeedback).toHaveBeenCalledTimes(1);
  });

  it('logs sanitized, deduplicated zero-result searches via dataService.logSearch', async () => {
    const user = userEvent.setup();
    const { service, logSearch } = createSpyDataService();
    const router = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/c/demo/search'],
    });

    render(
      <AppProviders dataService={service}>
        <RouterProvider router={router} />
      </AppProviders>,
    );

    const input = await screen.findByRole('searchbox');
    await user.click(input);
    await user.paste('zxqphotocopy +91 9876543210 user@example.com');

    await waitFor(
      () => {
        expect(logSearch).toHaveBeenCalledTimes(1);
      },
      { timeout: 2000 },
    );

    expect(logSearch).toHaveBeenCalledWith(
      'demo',
      expect.objectContaining({
        query: 'zxqphotocopy',
        lang: 'en',
        count: 1,
      }),
    );
  });
});
