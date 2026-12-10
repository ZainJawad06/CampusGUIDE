import type { ReactNode } from 'react';
import { Navigate, createBrowserRouter, type RouteObject } from 'react-router-dom';
import { NotFoundView } from '../components/NotFoundView';
import { ADMIN_CHILD_SECTIONS } from '../features/admin/adminRoutesMeta';
import { DEFAULT_DATASET_ID } from './constants';
import { DefaultDatasetRedirect, UserLayout } from './layout';
import {
  AdminDashboardPage,
  AdminDatasetLayout,
  AdminDatasetsPage,
  AdminLayout,
  AdminLoginPage,
  AdminPlaceholderPage,
  AmbiguityEditorPage,
  ChecklistPage,
  CsvExportPage,
  CsvImportPage,
  EmergencyEditorPage,
  EmergencyPage,
  FeedbackPage,
  HomePage,
  JourneysEditorPage,
  LiveCheckPage,
  LocationPage,
  LocationsEditorPage,
  MembersPage,
  MorePage,
  NoticesEditorPage,
  OverridesEditorPage,
  PlatformAdminsPage,
  PlatformDatasetsPage,
  PrivacyPage,
  PublishPage,
  QrSheetPage,
  RouteSuspense,
  SearchLogPage,
  SearchPage,
  SettingsEditorPage,
  SetupWizardPage,
  SituationsEditorPage,
} from './lazyRoutes';

function wrap(node: ReactNode) {
  return <RouteSuspense>{node}</RouteSuspense>;
}

export function createAppRoutes(): RouteObject[] {
  return [
    {
      path: '/',
      element: <Navigate to={`/c/${DEFAULT_DATASET_ID}`} replace />,
    },
    { path: '/l/:locationId', element: <DefaultDatasetRedirect suffix="/l" /> },
    { path: '/checklist/:role?', element: <DefaultDatasetRedirect suffix="/checklist" /> },
    { path: '/search', element: <DefaultDatasetRedirect suffix="/search" /> },
    { path: '/emergency', element: <DefaultDatasetRedirect suffix="/emergency" /> },
    { path: '/more', element: <DefaultDatasetRedirect suffix="/more" /> },
    { path: '/privacy', element: <DefaultDatasetRedirect suffix="/privacy" /> },
    {
      path: '/c/:datasetId',
      element: <UserLayout />,
      children: [
        { index: true, element: wrap(<HomePage />) },
        { path: 'l/:locationId', element: wrap(<LocationPage />) },
        { path: 'checklist/:role?', element: wrap(<ChecklistPage />) },
        { path: 'search', element: wrap(<SearchPage />) },
        { path: 'emergency', element: wrap(<EmergencyPage />) },
        { path: 'more', element: wrap(<MorePage />) },
        { path: 'privacy', element: wrap(<PrivacyPage />) },
      ],
    },
    {
      path: '/admin/login',
      element: wrap(<AdminLoginPage />),
    },
    ...(import.meta.env.DEV
      ? [
          {
            path: '/dev/live/:datasetId',
            element: wrap(<LiveCheckPage />),
          },
        ]
      : []),
    {
      path: '/admin',
      element: wrap(<AdminLayout />),
      children: [
        { index: true, element: wrap(<AdminDatasetsPage />) },
        { path: 'platform/datasets', element: wrap(<PlatformDatasetsPage />) },
        { path: 'platform/admins', element: wrap(<PlatformAdminsPage />) },
        {
          path: 'd/:datasetId',
          element: wrap(<AdminDatasetLayout />),
          children: [
            { index: true, element: wrap(<AdminDashboardPage />) },
            ...ADMIN_CHILD_SECTIONS.map((sec) => {
              const element = (() => {
                switch (sec.slug) {
                  case 'setup':
                    return <SetupWizardPage />;
                  case 'import':
                    return <CsvImportPage />;
                  case 'export':
                    return <CsvExportPage />;
                  case 'locations':
                    return <LocationsEditorPage />;
                  case 'journeys':
                    return <JourneysEditorPage />;
                  case 'situations':
                    return <SituationsEditorPage />;
                  case 'ambiguity':
                    return <AmbiguityEditorPage />;
                  case 'notices':
                    return <NoticesEditorPage />;
                  case 'emergency':
                    return <EmergencyEditorPage />;
                  case 'overrides':
                    return <OverridesEditorPage />;
                  case 'settings':
                    return <SettingsEditorPage />;
                  case 'feedback':
                    return <FeedbackPage />;
                  case 'search-log':
                    return <SearchLogPage />;
                  case 'publish':
                    return <PublishPage />;
                  case 'members':
                    return <MembersPage />;
                  case 'qr-sheet':
                    return <QrSheetPage />;
                  default:
                    return <AdminPlaceholderPage title={sec.title} promptNumber={3} />;
                }
              })();
              return { path: sec.slug, element: wrap(element) };
            }),
          ],
        },
      ],
    },
    {
      path: '*',
      element: (
        <main className="min-h-screen">
          <NotFoundView title="Page not found" message="The requested page could not be found." />
        </main>
      ),
    },
  ];
}

export function createAppRouter() {
  return createBrowserRouter(createAppRoutes());
}
