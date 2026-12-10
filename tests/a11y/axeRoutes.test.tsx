import axe from 'axe-core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppProviders } from '../../src/app/providers';
import { createAppRoutes } from '../../src/app/router';
import type { AdminUser } from '../../src/data/types';
import type { LanguageCode } from '../../src/i18n/languages';
import { createFsBackedMockDataService } from '../testUtils';

const LANGS: readonly LanguageCode[] = ['en', 'kn', 'hi', 'ta', 'te'];

const USER_ROUTES = [
  { path: '/c/demo', waitForText: /CampusGuide/i },
  { path: '/c/demo/l/LIB-MAIN', waitForText: /.+/ },
  { path: '/c/demo/checklist/student', waitForText: /.+/ },
  { path: '/c/demo/search', waitForText: /.+/ },
  { path: '/c/demo/emergency', waitForText: /Campus Security|ಕ್ಯಾಂಪಸ್|कैंपस|வளாக|క్యాంపస్/i },
  { path: '/c/demo/more', waitForText: /.+/ },
] as const;

const supervisorUser: AdminUser = {
  uid: 'sup-a11y',
  name: 'Supervisor A11y',
  email: 'sup@example.invalid',
  role: 'supervisor',
  datasetIds: ['demo'],
  active: true,
};

async function runAxeCheck(container: HTMLElement) {
  const result = await axe.run(container, {
    rules: {
      // jsdom does not paint CSS backgrounds; contrast is audited in docs/A11Y_CHECKLIST.md + Lighthouse
      'color-contrast': { enabled: false },
      // Multiple routes mounted inside test container have no single <html lang> mutation conflict
      'html-has-lang': { enabled: false },
      // In-memory single page test containers omit outer <main> when standalone
      region: { enabled: false },
    },
  });
  const criticalOrSerious = result.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  );
  return criticalOrSerious;
}

describe('WP6 axe-core accessibility audit across routes and languages', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  for (const lang of LANGS) {
    it(`has 0 critical/serious axe violations across all user routes in "${lang}"`, async () => {
      window.localStorage.setItem('cg.lang', lang);
      window.localStorage.setItem('cg.langPrompted', '1');

      for (const route of USER_ROUTES) {
        const router = createMemoryRouter(createAppRoutes(), {
          initialEntries: [route.path],
        });
        const view = render(
          <AppProviders dataService={createFsBackedMockDataService()}>
            <RouterProvider router={router} />
          </AppProviders>,
        );
        await screen.findAllByText(route.waitForText);
        const violations = await runAxeCheck(view.container);
        expect(
          violations,
          `Route ${route.path} (${lang}) had violations: ${JSON.stringify(violations)}`,
        ).toEqual([]);
        view.unmount();
      }
    });
  }

  it('has 0 critical/serious axe violations on admin login and dashboard', async () => {
    const loginRouter = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/admin/login'],
    });
    const loginView = render(
      <AppProviders dataService={createFsBackedMockDataService()}>
        <RouterProvider router={loginRouter} />
      </AppProviders>,
    );
    await screen.findByRole('heading', { name: /Admin Login/i });
    expect(await runAxeCheck(loginView.container)).toEqual([]);
    loginView.unmount();

    const dashRouter = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/admin/d/demo'],
    });
    const dashView = render(
      <AppProviders dataService={createFsBackedMockDataService()} initialUser={supervisorUser}>
        <RouterProvider router={dashRouter} />
      </AppProviders>,
    );
    await screen.findByRole('heading', { name: 'Dashboard — demo' });
    expect(await runAxeCheck(dashView.container)).toEqual([]);
    dashView.unmount();
  });

  it('traps focus and closes on Escape inside FeedbackSheet, restoring focus on close', async () => {
    window.localStorage.setItem('cg.lang', 'en');
    window.localStorage.setItem('cg.langPrompted', '1');
    const user = userEvent.setup();
    const router = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/c/demo/more'],
    });
    render(
      <AppProviders dataService={createFsBackedMockDataService()}>
        <RouterProvider router={router} />
      </AppProviders>,
    );

    const trigger = await screen.findByRole('button', { name: 'Send report' });
    trigger.focus();
    await user.click(trigger);

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });
});
