import { lazy, Suspense, type ReactNode } from 'react';

// Lazy-loaded user routes (keeps Fuse.js out of Home/QR landing entry)
export const HomePage = lazy(() => import('../features/user/HomePage'));
export const LocationPage = lazy(() => import('../features/user/LocationPage'));
export const ChecklistPage = lazy(() => import('../features/user/ChecklistPage'));
export const SearchPage = lazy(() => import('../features/user/SearchPage'));
export const EmergencyPage = lazy(() => import('../features/user/EmergencyPage'));
export const MorePage = lazy(() => import('../features/user/More'));
export const PrivacyPage = lazy(() => import('../features/user/PrivacyPage'));

// Lazy-loaded admin portal routes (visitors never download admin, Auth, QR, CSV, or Zip code)
export const AdminLoginPage = lazy(() =>
  import('../features/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage })),
);
export const AdminLayout = lazy(() =>
  import('../features/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })),
);
export const AdminDatasetsPage = lazy(() =>
  import('../features/admin/AdminDatasetsPage').then((m) => ({ default: m.AdminDatasetsPage })),
);
export const AdminDatasetLayout = lazy(() =>
  import('../features/admin/AdminDatasetLayout').then((m) => ({ default: m.AdminDatasetLayout })),
);
export const AdminDashboardPage = lazy(() =>
  import('../features/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
);
export const PlatformDatasetsPage = lazy(() =>
  import('../features/admin/PlatformDatasetsPage').then((m) => ({
    default: m.PlatformDatasetsPage,
  })),
);
export const PlatformAdminsPage = lazy(() =>
  import('../features/admin/PlatformAdminsPage').then((m) => ({ default: m.PlatformAdminsPage })),
);
export const SetupWizardPage = lazy(() =>
  import('../features/admin/SetupWizardPage').then((m) => ({ default: m.SetupWizardPage })),
);
export const CsvImportPage = lazy(() =>
  import('../features/admin/CsvImportPage').then((m) => ({ default: m.CsvImportPage })),
);
export const CsvExportPage = lazy(() =>
  import('../features/admin/CsvExportPage').then((m) => ({ default: m.CsvExportPage })),
);
export const LocationsEditorPage = lazy(() =>
  import('../features/admin/editors/LocationsEditorPage').then((m) => ({
    default: m.LocationsEditorPage,
  })),
);
export const JourneysEditorPage = lazy(() =>
  import('../features/admin/editors/JourneysEditorPage').then((m) => ({
    default: m.JourneysEditorPage,
  })),
);
export const SituationsEditorPage = lazy(() =>
  import('../features/admin/editors/SituationsEditorPage').then((m) => ({
    default: m.SituationsEditorPage,
  })),
);
export const AmbiguityEditorPage = lazy(() =>
  import('../features/admin/editors/AmbiguityEditorPage').then((m) => ({
    default: m.AmbiguityEditorPage,
  })),
);
export const NoticesEditorPage = lazy(() =>
  import('../features/admin/editors/NoticesEditorPage').then((m) => ({
    default: m.NoticesEditorPage,
  })),
);
export const EmergencyEditorPage = lazy(() =>
  import('../features/admin/editors/EmergencyEditorPage').then((m) => ({
    default: m.EmergencyEditorPage,
  })),
);
export const OverridesEditorPage = lazy(() =>
  import('../features/admin/editors/OverridesEditorPage').then((m) => ({
    default: m.OverridesEditorPage,
  })),
);
export const SettingsEditorPage = lazy(() =>
  import('../features/admin/editors/SettingsEditorPage').then((m) => ({
    default: m.SettingsEditorPage,
  })),
);
export const FeedbackPage = lazy(() =>
  import('../features/admin/FeedbackPage').then((m) => ({ default: m.FeedbackPage })),
);
export const SearchLogPage = lazy(() =>
  import('../features/admin/SearchLogPage').then((m) => ({ default: m.SearchLogPage })),
);
export const PublishPage = lazy(() =>
  import('../features/admin/PublishPage').then((m) => ({ default: m.PublishPage })),
);
export const MembersPage = lazy(() =>
  import('../features/admin/MembersPage').then((m) => ({ default: m.MembersPage })),
);
export const QrSheetPage = lazy(() =>
  import('../features/admin/QrSheetPage').then((m) => ({ default: m.QrSheetPage })),
);
export const AdminPlaceholderPage = lazy(() =>
  import('../features/admin/AdminPlaceholderPage').then((m) => ({
    default: m.AdminPlaceholderPage,
  })),
);
export const LiveCheckPage = lazy(() =>
  import('../features/dev/LiveCheck').then((m) => ({ default: m.LiveCheckPage })),
);

export function RouteSuspense({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center p-4 pi-mono text-[13px] text-[var(--cream-text)]">
          Loading...
        </div>
      }
    >
      {children}
    </Suspense>
  );
}
