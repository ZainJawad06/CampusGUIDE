import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppProviders } from '../src/app/providers';
import { createAppRoutes } from '../src/app/router';
import { LANGUAGE_STORAGE_KEY } from '../src/i18n';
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

describe('language switching and dataset language limits', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('persists selected language across remount', async () => {
    const user = userEvent.setup();
    const firstRender = renderAtRoute('/c/demo/more');

    expect(await screen.findByRole('heading', { name: 'more' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Change' }));
    await user.click(await screen.findByRole('button', { name: /Kannada/i }));

    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('kn');
    expect(document.documentElement.lang).toBe('kn');
    expect(document.documentElement.classList.contains('font-lang-kn')).toBe(true);

    firstRender.unmount();

    renderAtRoute('/c/demo/l/GATE-MAIN');
    expect(await screen.findByRole('heading', { name: 'ಡೆಮೊ ಮುಖ್ಯ ದ್ವಾರ' })).toBeInTheDocument();
  });

  it('only lists the active dataset enabled languages in the chooser', async () => {
    const user = userEvent.setup();
    renderAtRoute('/c/sample-college/more');

    await user.click(await screen.findByRole('button', { name: 'Change' }));
    const list = await screen.findByRole('list', { name: 'Language' });
    const buttons = Array.from(list.querySelectorAll('button'));
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.textContent).toContain('English');
  });
});
