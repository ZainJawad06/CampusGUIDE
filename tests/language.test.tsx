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
    const firstRender = renderAtRoute('/c/demo/l/GATE-MAIN');

    expect(await screen.findByRole('heading', { name: 'Demo Main Gate' })).toBeInTheDocument();

    const select = screen.getByRole('combobox');
    await user.selectOptions(select, 'kn');

    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('kn');
    expect(await screen.findByRole('heading', { name: 'ಡೆಮೊ ಮುಖ್ಯ ದ್ವಾರ' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('kn');
    expect(document.documentElement.classList.contains('font-lang-kn')).toBe(true);

    firstRender.unmount();

    renderAtRoute('/c/demo/l/GATE-MAIN');
    expect(await screen.findByRole('heading', { name: 'ಡೆಮೊ ಮುಖ್ಯ ದ್ವಾರ' })).toBeInTheDocument();
  });

  it('only lists the active dataset enabled languages in the switcher', async () => {
    renderAtRoute('/c/sample-college');

    const select = await screen.findByRole('combobox');
    const options = Array.from(select.querySelectorAll('option')).map((opt) => opt.value);
    expect(options).toEqual(['en']);
  });
});
