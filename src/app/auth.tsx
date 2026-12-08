import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { AdminUser } from '../data/types';
import { assertDevFakeAuthAllowed, isDevFakeAuthEnabled } from './guards';

export const DEV_PRESET_USERS: readonly AdminUser[] = [
  {
    uid: 'dev-owner',
    name: 'Platform Owner (Dev)',
    email: 'owner@campusguide.local',
    role: 'owner',
    datasetIds: [],
    active: true,
  },
  {
    uid: 'dev-supervisor-demo',
    name: 'Demo Supervisor (Dev)',
    email: 'supervisor-demo@campusguide.local',
    role: 'supervisor',
    datasetIds: ['demo'],
    active: true,
  },
  {
    uid: 'dev-editor-demo',
    name: 'Demo Editor (Dev)',
    email: 'editor-demo@campusguide.local',
    role: 'editor',
    datasetIds: ['demo'],
    active: true,
  },
  {
    uid: 'dev-editor-sample',
    name: 'Sample College Editor (Dev)',
    email: 'editor-sample@campusguide.local',
    role: 'editor',
    datasetIds: ['sample-college'],
    active: true,
  },
];

interface AuthContextValue {
  user: AdminUser | null;
  devFakeAuthAvailable: boolean;
  loginAsDevUser: (user: AdminUser) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  children: ReactNode;
  initialUser?: AdminUser | null;
}

export function AuthProvider({ children, initialUser = null }: AuthProviderProps) {
  const [user, setUser] = useState<AdminUser | null>(initialUser);
  const devFakeAuthAvailable = isDevFakeAuthEnabled();

  const loginAsDevUser = useCallback((nextUser: AdminUser) => {
    assertDevFakeAuthAllowed();
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      devFakeAuthAvailable,
      loginAsDevUser,
      logout,
    }),
    [user, devFakeAuthAvailable, loginAsDevUser, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an <AuthProvider>');
  }
  return ctx;
}
