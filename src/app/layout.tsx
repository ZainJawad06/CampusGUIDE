import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, Outlet, useLocation, useOutletContext, useParams } from 'react-router-dom';
import { AppErrorBoundary } from '../components/AppErrorBoundary';
import { DemoBanner } from '../components/DemoBanner';
import { NotFoundView } from '../components/NotFoundView';
import { PwaUpdateToast } from '../components/PwaUpdateToast';
import { useDataset } from '../data/provider';
import type { DatasetData } from '../data/types';
import { DEFAULT_DATASET_ID } from './constants';

export function DefaultDatasetRedirect({ suffix }: { suffix: string }) {
  const { locationId, role } = useParams<{ locationId?: string; role?: string }>();
  const { search } = useLocation();
  let target = `/c/${DEFAULT_DATASET_ID}${suffix}`;
  if (locationId) {
    target = `/c/${DEFAULT_DATASET_ID}/l/${locationId}`;
  } else if (role) {
    target = `/c/${DEFAULT_DATASET_ID}/checklist/${role}`;
  }
  return <Navigate to={`${target}${search}`} replace />;
}

export function useActiveDataset(): DatasetData {
  return useOutletContext<DatasetData>();
}

export function UserLayout() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { pathname } = useLocation();
  const { data, loading, error } = useDataset(datasetId);
  const { t } = useTranslation();
  const isEmergencyRoute = pathname.endsWith('/emergency');

  // Preload Home chunk concurrently with dataset loading so mobile LCP has no sequential RTT waterfall
  useEffect(() => {
    const trimmed = pathname.replace(/\/+$/, '');
    if (trimmed === `/c/${datasetId}` || trimmed === '') {
      void import('../features/user/HomePage');
    }
  }, [datasetId, pathname]);

  // Emergency panel must remain immediately functional offline without waiting for network
  if (isEmergencyRoute && (!data || loading || error)) {
    return (
      <div className="min-h-screen bg-[var(--stage-bg)]">
        <main id="main-content">
          <Outlet context={data ?? undefined} />
        </main>
        <PwaUpdateToast />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="pi-portal-root">
        <div className="cg-shell pi-navy-solid items-center justify-center p-6">
          <p role="status" className="pi-mono text-[14px] font-medium text-[var(--ink-muted)]">
            {t('app.loading')}
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen">
        <NotFoundView title={t('errors.genericTitle')} message={t('errors.genericBody')} />
      </main>
    );
  }

  if (!data) {
    return (
      <main className="min-h-screen">
        <NotFoundView
          title={t('errors.datasetNotFoundTitle')}
          message={t('errors.datasetNotFoundBody', { datasetId })}
        />
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--stage-bg)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-[var(--paper)] focus:px-4 focus:py-2 focus:pi-mono focus:text-[13px] focus:font-bold focus:text-[var(--ink)] focus:shadow-lg"
      >
        {t('app.skipToContent')}
      </a>

      {data.config.isDemo && <DemoBanner />}

      <main id="main-content">
        <AppErrorBoundary variant="route" datasetId={data.config.id} resetKey={pathname}>
          <Outlet context={data} />
        </AppErrorBoundary>
      </main>

      <PwaUpdateToast />
    </div>
  );
}
