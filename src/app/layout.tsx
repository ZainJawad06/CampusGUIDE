import { useTranslation } from 'react-i18next';
import { Link, Outlet, useOutletContext, useParams } from 'react-router-dom';
import { DemoBanner } from '../components/DemoBanner';
import { EmergencyBar } from '../components/EmergencyBar';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { NotFoundView } from '../components/NotFoundView';
import { useDataset, useLanguage } from '../data/provider';
import { getText } from '../data/schemas';
import type { DatasetData } from '../data/types';
import { APP_NAME } from './constants';

export function useActiveDataset(): DatasetData {
  return useOutletContext<DatasetData>();
}

export function UserLayout() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { data, loading, error } = useDataset(datasetId);
  const { language } = useLanguage();
  const { t } = useTranslation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-muted p-4 text-text-muted">
        <p className="text-base font-medium">{t('app.loading')}</p>
      </div>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-surface-muted p-4">
        <NotFoundView title={t('errors.genericTitle')} message={t('errors.genericBody')} />
      </main>
    );
  }

  if (!data) {
    return (
      <main className="min-h-screen bg-surface-muted p-4">
        <NotFoundView
          title={t('errors.datasetNotFoundTitle')}
          message={t('errors.datasetNotFoundBody', { datasetId })}
        />
      </main>
    );
  }

  const campusName = getText(data.config.name, language);
  const basePath = `/c/${data.config.id}`;

  return (
    <div className="flex min-h-screen flex-col bg-surface-muted text-text">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-white"
      >
        {t('app.skipToContent')}
      </a>

      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-col">
            <Link to={basePath} className="text-lg font-bold text-primary hover:underline">
              {APP_NAME}
            </Link>
            <span className="text-sm font-medium text-text-muted">{campusName}</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <LanguageSwitcher />
            <EmergencyBar datasetId={data.config.id} />
          </div>
        </div>

        <nav
          aria-label="Campus navigation"
          className="mx-auto flex max-w-4xl flex-wrap gap-2 border-t border-border/60 px-4 py-2"
        >
          <Link
            to={basePath}
            className="inline-flex min-h-[44px] items-center rounded-md px-3 py-2 text-sm font-medium text-text hover:bg-surface-muted"
          >
            {t('nav.home')}
          </Link>
          <Link
            to={`${basePath}/checklist`}
            className="inline-flex min-h-[44px] items-center rounded-md px-3 py-2 text-sm font-medium text-text hover:bg-surface-muted"
          >
            {t('nav.checklist')}
          </Link>
          <Link
            to={`${basePath}/search`}
            className="inline-flex min-h-[44px] items-center rounded-md px-3 py-2 text-sm font-medium text-text hover:bg-surface-muted"
          >
            {t('nav.search')}
          </Link>
        </nav>
      </header>

      {data.config.isDemo && <DemoBanner />}

      <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-6">
        <Outlet context={data} />
      </main>

      <footer className="border-t border-border bg-surface px-4 py-4 text-sm text-text-muted">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2">
          <span>{t('app.dataUpdated', { date: data.meta.updatedAt })}</span>
          <div className="flex items-center gap-4">
            <Link to={`${basePath}/privacy`} className="underline hover:text-text">
              {t('app.privacyNote')}
            </Link>
            <Link to="/admin" className="underline hover:text-text">
              {t('nav.admin')}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
