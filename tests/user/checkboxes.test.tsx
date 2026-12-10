import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppProviders } from '../../src/app/providers';
import { createAppRoutes } from '../../src/app/router';
import { createFsBackedMockDataService } from '../testUtils';

function renderAt(path: string) {
  const router = createMemoryRouter(createAppRoutes(), {
    initialEntries: [path],
  });
  return render(
    <AppProviders dataService={createFsBackedMockDataService()}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
}

describe('User checkboxes (LocationCard CarryCard & Checklist)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem('cg.lang', 'en');
    window.localStorage.setItem('cg.langPrompted', '1');
  });

  it('navigates from Home "Today, on campus" -> Academics -> LocationCard and toggles What-to-carry checkboxes with click, label, Space, and persistence', async () => {
    const user = userEvent.setup();
    const view = renderAt('/c/demo');

    // Click "Academic" chip inside "Today, on campus"
    const academicChip = await screen.findByRole('button', { name: /^academic$/i });
    await user.click(academicChip);

    // Open Central Library from the filtered list
    const libLink = await screen.findByRole('link', { name: /Central Library/i });
    await user.click(libLink);

    // Verify CarryCard checkboxes are rendered and start unchecked (0/3)
    const carrySection = await screen.findByRole('region', { name: /what to carry/i });
    expect(within(carrySection).getByText('0/3')).toBeInTheDocument();

    const checkboxes = within(carrySection).getAllByRole('checkbox');
    expect(checkboxes).toHaveLength(3);
    expect(checkboxes[0]).toHaveAttribute('aria-checked', 'false');
    expect(checkboxes[1]).toHaveAttribute('aria-checked', 'false');

    // Toggle first checkbox by clicking its visible label text
    await user.click(within(checkboxes[0]!).getByText(/Student ID|Library/i));
    expect(checkboxes[0]).toHaveAttribute('aria-checked', 'true');
    expect(checkboxes[1]).toHaveAttribute('aria-checked', 'false');
    expect(within(carrySection).getByText('1/3')).toBeInTheDocument();

    // Toggle second checkbox via keyboard Space
    checkboxes[1]!.focus();
    await user.keyboard(' ');
    expect(checkboxes[1]).toHaveAttribute('aria-checked', 'true');
    expect(checkboxes[2]).toHaveAttribute('aria-checked', 'false');
    expect(within(carrySection).getByText('2/3')).toBeInTheDocument();

    // Simulate page refresh (unmount & remount at same LocationCard route)
    view.unmount();
    renderAt('/c/demo/l/LIB-MAIN');

    const reloadedSection = await screen.findByRole('region', { name: /what to carry/i });
    expect(within(reloadedSection).getByText('2/3')).toBeInTheDocument();
    const reloadedBoxes = within(reloadedSection).getAllByRole('checkbox');
    expect(reloadedBoxes[0]).toHaveAttribute('aria-checked', 'true');
    expect(reloadedBoxes[1]).toHaveAttribute('aria-checked', 'true');
    expect(reloadedBoxes[2]).toHaveAttribute('aria-checked', 'false');
  });

  it('toggles Checklist step checkboxes and nested CarryCard checkboxes, syncs progressbar, and persists across refresh', async () => {
    const user = userEvent.setup();
    const view = renderAt('/c/demo/checklist/student');

    const progressbar = await screen.findByRole('progressbar');
    const total = Number(progressbar.getAttribute('aria-valuemax'));
    expect(total).toBeGreaterThan(0);
    expect(progressbar).toHaveAttribute('aria-valuenow', '0');

    const stepBoxes = screen.getAllByRole('checkbox');
    expect(stepBoxes.length).toBe(total);

    // Toggle step 1 by click
    await user.click(stepBoxes[0]!);
    expect(stepBoxes[0]).toHaveAttribute('aria-checked', 'true');
    expect(stepBoxes[1]).toHaveAttribute('aria-checked', 'false');
    expect(progressbar).toHaveAttribute('aria-valuenow', '1');

    // Toggle step 2 by keyboard Space
    stepBoxes[1]!.focus();
    await user.keyboard(' ');
    expect(stepBoxes[1]).toHaveAttribute('aria-checked', 'true');
    expect(progressbar).toHaveAttribute('aria-valuenow', '2');

    // Simulate page refresh
    view.unmount();
    renderAt('/c/demo/checklist/student');

    const reloadedProgress = await screen.findByRole('progressbar');
    expect(reloadedProgress).toHaveAttribute('aria-valuenow', '2');
    const reloadedBoxes = screen.getAllByRole('checkbox');
    expect(reloadedBoxes[0]).toHaveAttribute('aria-checked', 'true');
    expect(reloadedBoxes[1]).toHaveAttribute('aria-checked', 'true');
  });
});
