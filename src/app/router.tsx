import { Navigate, createBrowserRouter, type RouteObject } from 'react-router-dom';
import { NotFoundView } from '../components/NotFoundView';
import { AdminDashboardPage } from '../features/admin/AdminDashboardPage';
import { AdminDatasetLayout } from '../features/admin/AdminDatasetLayout';
import { AdminDatasetsPage } from '../features/admin/AdminDatasetsPage';
import { AdminLayout } from '../features/admin/AdminLayout';
import { AdminLoginPage } from '../features/admin/AdminLoginPage';
import { AdminPlaceholderPage } from '../features/admin/AdminPlaceholderPage';
import { ADMIN_CHILD_SECTIONS } from '../features/admin/adminRoutesMeta';
import { CsvExportPage } from '../features/admin/CsvExportPage';
import { CsvImportPage } from '../features/admin/CsvImportPage';
import { AmbiguityEditorPage } from '../features/admin/editors/AmbiguityEditorPage';
import { EmergencyEditorPage } from '../features/admin/editors/EmergencyEditorPage';
import { JourneysEditorPage } from '../features/admin/editors/JourneysEditorPage';
import { LocationsEditorPage } from '../features/admin/editors/LocationsEditorPage';
import { NoticesEditorPage } from '../features/admin/editors/NoticesEditorPage';
import { OverridesEditorPage } from '../features/admin/editors/OverridesEditorPage';
import { SettingsEditorPage } from '../features/admin/editors/SettingsEditorPage';
import { SituationsEditorPage } from '../features/admin/editors/SituationsEditorPage';
import { FeedbackPage } from '../features/admin/FeedbackPage';
import { MembersPage } from '../features/admin/MembersPage';
import { PlatformAdminsPage } from '../features/admin/PlatformAdminsPage';
import { PlatformDatasetsPage } from '../features/admin/PlatformDatasetsPage';
import { PublishPage } from '../features/admin/PublishPage';
import { QrSheetPage } from '../features/admin/QrSheetPage';
import { SearchLogPage } from '../features/admin/SearchLogPage';
import { SetupWizardPage } from '../features/admin/SetupWizardPage';
import { LiveCheckPage } from '../features/dev/LiveCheck';
import { ChecklistPage } from '../features/user/ChecklistPage';
import { EmergencyPage } from '../features/user/EmergencyPage';
import { HomePage } from '../features/user/HomePage';
import { LocationPage } from '../features/user/LocationPage';
import More from '../features/user/More';
import { PrivacyPage } from '../features/user/PrivacyPage';
import { SearchPage } from '../features/user/SearchPage';
import { DEFAULT_DATASET_ID } from './constants';
import { DefaultDatasetRedirect, UserLayout } from './layout';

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
        { index: true, element: <HomePage /> },
        { path: 'l/:locationId', element: <LocationPage /> },
        { path: 'checklist/:role?', element: <ChecklistPage /> },
        { path: 'search', element: <SearchPage /> },
        { path: 'emergency', element: <EmergencyPage /> },
        { path: 'more', element: <More /> },
        { path: 'privacy', element: <PrivacyPage /> },
      ],
    },
    {
      path: '/admin/login',
      element: <AdminLoginPage />,
    },
    ...(import.meta.env.DEV
      ? [
          {
            path: '/dev/live/:datasetId',
            element: <LiveCheckPage />,
          },
        ]
      : []),
    {
      path: '/admin',
      element: <AdminLayout />,
      children: [
        { index: true, element: <AdminDatasetsPage /> },
        { path: 'platform/datasets', element: <PlatformDatasetsPage /> },
        { path: 'platform/admins', element: <PlatformAdminsPage /> },
        {
          path: 'd/:datasetId',
          element: <AdminDatasetLayout />,
          children: [
            { index: true, element: <AdminDashboardPage /> },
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
              return { path: sec.slug, element };
            }),
          ],
        },
      ],
    },
    {
      path: '*',
      element: (
        <main className="min-h-screen bg-surface-muted p-4">
          <NotFoundView title="Page not found" message="The requested page could not be found." />
        </main>
      ),
    },
  ];
}

export function createAppRouter() {
  return createBrowserRouter(createAppRoutes());
}
