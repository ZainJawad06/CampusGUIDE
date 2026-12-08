import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import type { DataService } from '../data/dataService';
import { DataProvider } from '../data/provider';
import type { AdminUser } from '../data/types';
import i18n from '../i18n';
import { AuthProvider } from './auth';

export interface AppProvidersProps {
  children: ReactNode;
  dataService?: DataService;
  initialUser?: AdminUser | null;
}

export function AppProviders({ children, dataService, initialUser }: AppProvidersProps) {
  return (
    <I18nextProvider i18n={i18n}>
      <AuthProvider initialUser={initialUser}>
        <DataProvider service={dataService}>{children}</DataProvider>
      </AuthProvider>
    </I18nextProvider>
  );
}
