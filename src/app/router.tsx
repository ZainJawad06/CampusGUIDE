import { Navigate, createBrowserRouter, type RouteObject } from 'react-router-dom';
import { NotFoundView } from '../components/NotFoundView';
import { AdminDashboardPage } from '../features/admin/AdminDashboardPage';
import { AdminDatasetLayout } from '../features/admin/AdminDatasetLayout';
import { AdminDatasetsPage } from '../features/admin/AdminDatasetsPage';
import { AdminLayout } from '../features/admin/AdminLayout';
import { AdminLoginPage } from '../features/admin/AdminLoginPage';
import { AdminPlaceholderPage } from '../features/admin/AdminPlaceholderPage';
import { ADMIN_CHILD_SECTIONS } from '../features/admin/adminRoutesMeta';
import { MembersPage } from '../features/admin/MembersPage';
import { PlatformAdminsPage } from '../features/admin/PlatformAdminsPage';
import { PlatformDatasetsPage } from '../features/admin/PlatformDatasetsPage';
import { LiveCheckPage } from '../features/dev/LiveCheck';
import { ChecklistPage } from '../features/user/ChecklistPage';
import { EmergencyPage } from '../features/user/EmergencyPage';
import { HomePage } from '../features/user/HomePage';
import { LocationPage } from '../features/user/LocationPage';
import { PrivacyPage } from '../features/user/PrivacyPage';
import { SearchPage } from '../features/user/SearchPage';
import { DEFAULT_DATASET_ID } from './constants';
import { UserLayout } from './layout';

export function createAppRoutes(): RouteObject[] {
  return [
    {
      path: '/',
      element: <Navigate to={`/c/${DEFAULT_DATASET_ID}`} replace />,
    },
    {
      path: '/c/:datasetId',
      element: <UserLayout />,
      children: [
        { index: true, element: <HomePage /> },
        { path: 'l/:locationId', element: <LocationPage /> },
        { path: 'checklist/:role?', element: <ChecklistPage /> },
        { path: 'search', element: <SearchPage /> },
        { path: 'emergency', element: <EmergencyPage /> },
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
            ...ADMIN_CHILD_SECTIONS.map((sec) => ({
              path: sec.slug,
              element:
                sec.slug === 'members' ? (
                  <MembersPage />
                ) : (
                  <AdminPlaceholderPage
                    title={sec.title}
                    promptNumber={sec.phase === '3B' ? 3 : 3}
                  />
                ),
            })),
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
