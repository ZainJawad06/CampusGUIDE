import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AdminRecord, AdminUser, DatasetMember, DatasetMemberRole } from '../data/types';
import { hasFirebaseConfig } from '../lib/firebase/env';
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

export type ScopedAdminRole = 'owner' | DatasetMemberRole;

export interface AuthContextValue {
  user: AdminUser | null;
  admin: AdminRecord | null;
  memberships: DatasetMember[];
  loading: boolean;
  authError: string | null;
  isFirebaseEnabled: boolean;
  isPlatformOwner: boolean;
  devFakeAuthAvailable: boolean;
  getDatasetRole: (datasetId: string) => ScopedAdminRole | null;
  ensureAuthListener: () => void;
  loginAsDevUser: (user: AdminUser) => void;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  clearAuthError: () => void;
  refreshMemberships: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  children: ReactNode;
  initialUser?: AdminUser | null;
}

function deriveFromAdminUser(u: AdminUser): {
  admin: AdminRecord;
  memberships: DatasetMember[];
} {
  const admin: AdminRecord = {
    uid: u.uid,
    name: u.name,
    email: u.email,
    active: u.active,
    isPlatformOwner: u.role === 'owner',
  };
  const memberships: DatasetMember[] =
    u.role === 'owner'
      ? []
      : u.datasetIds.map((datasetId) => ({
          uid: u.uid,
          datasetId,
          role: u.role === 'supervisor' ? 'supervisor' : 'editor',
          name: u.name,
          email: u.email,
          active: u.active,
        }));
  return { admin, memberships };
}

function toSummaryAdminUser(
  admin: AdminRecord,
  memberships: DatasetMember[],
): AdminUser {
  const activeMemberships = memberships.filter((m) => m.active);
  const hasSupervisor = activeMemberships.some((m) => m.role === 'supervisor');
  const role: AdminUser['role'] = admin.isPlatformOwner
    ? 'owner'
    : hasSupervisor
      ? 'supervisor'
      : 'editor';
  return {
    uid: admin.uid,
    name: admin.name,
    email: admin.email,
    role,
    datasetIds: activeMemberships.map((m) => m.datasetId),
    active: admin.active,
  };
}

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many failed sign-in attempts. Please wait a moment and try again.';
    case 'auth/user-disabled':
      return 'This account has been disabled in Firebase Authentication.';
    case 'auth/network-request-failed':
      return 'Network error while reaching Firebase Authentication.';
    default:
      return err instanceof Error ? err.message : 'Sign-in failed.';
  }
}

async function loadAuthClients() {
  const [fbAuth, authClient, adminSvcMod] = await Promise.all([
    import('firebase/auth'),
    import('../lib/firebase/authClient'),
    import('../data/firestoreAdminService'),
  ]);
  return {
    ...fbAuth,
    auth: authClient.getFirebaseAuth(),
    adminService: adminSvcMod.createFirestoreAdminService(),
  };
}

function isInitialAdminPath(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.pathname.startsWith('/admin');
}

export function AuthProvider({ children, initialUser = null }: AuthProviderProps) {
  const devFakeAuthAvailable = isDevFakeAuthEnabled();
  const firebaseEnabled = initialUser === null && hasFirebaseConfig();

  const [authListenerActive, setAuthListenerActive] = useState<boolean>(
    () => firebaseEnabled && isInitialAdminPath(),
  );
  const [user, setUser] = useState<AdminUser | null>(initialUser);
  const [admin, setAdmin] = useState<AdminRecord | null>(() =>
    initialUser ? deriveFromAdminUser(initialUser).admin : null,
  );
  const [memberships, setMemberships] = useState<DatasetMember[]>(() =>
    initialUser ? deriveFromAdminUser(initialUser).memberships : [],
  );
  const [loading, setLoading] = useState<boolean>(
    () => firebaseEnabled && isInitialAdminPath(),
  );
  const [authError, setAuthError] = useState<string | null>(null);

  const ensureAuthListener = useCallback(() => {
    if (firebaseEnabled) {
      setAuthListenerActive(true);
    }
  }, [firebaseEnabled]);

  const loadFirebaseProfile = useCallback(async (uid: string) => {
    const { signOut, auth, adminService } = await loadAuthClients();
    const record = await adminService.getAdminRecord(uid);
    if (!record) {
      await signOut(auth);
      setUser(null);
      setAdmin(null);
      setMemberships([]);
      setAuthError(
        'Your Firebase user exists, but no admins profile was found. Ask a Platform Owner or Supervisor to add your UID.',
      );
      return;
    }
    if (!record.active) {
      await signOut(auth);
      setUser(null);
      setAdmin(null);
      setMemberships([]);
      setAuthError('Your admin account is currently deactivated. Contact the Platform Owner.');
      return;
    }

    const memberList = await adminService.listOwnMemberships(uid);
    const activeMembers = memberList.filter((m) => m.active);
    if (!record.isPlatformOwner && memberList.length > 0 && activeMembers.length === 0) {
      await signOut(auth);
      setUser(null);
      setAdmin(null);
      setMemberships([]);
      setAuthError(
        'Your dataset membership has been deactivated. Contact a Supervisor or Platform Owner.',
      );
      return;
    }

    setAdmin(record);
    setMemberships(memberList);
    setUser(toSummaryAdminUser(record, memberList));
    setAuthError(null);
  }, []);

  useEffect(() => {
    if (!firebaseEnabled || !authListenerActive) {
      return;
    }

    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    void loadAuthClients()
      .then(({ onAuthStateChanged, auth }) => {
        if (cancelled) return;
        unsubscribe = onAuthStateChanged(auth, (fbUser) => {
          if (!fbUser) {
            setUser(null);
            setAdmin(null);
            setMemberships([]);
            setLoading(false);
            return;
          }

          setLoading(true);
          loadFirebaseProfile(fbUser.uid)
            .catch((err: unknown) => {
              setUser(null);
              setAdmin(null);
              setMemberships([]);
              setAuthError(err instanceof Error ? err.message : 'Failed to load admin profile.');
            })
            .finally(() => {
              setLoading(false);
            });
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoading(false);
        setAuthError(err instanceof Error ? err.message : 'Failed to initialize auth.');
      });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [firebaseEnabled, authListenerActive, loadFirebaseProfile]);

  const loginAsDevUser = useCallback((nextUser: AdminUser) => {
    assertDevFakeAuthAllowed();
    const derived = deriveFromAdminUser(nextUser);
    setUser(nextUser);
    setAdmin(derived.admin);
    setMemberships(derived.memberships);
    setAuthError(null);
    setLoading(false);
  }, []);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      setAuthError(null);
      setLoading(true);
      setAuthListenerActive(true);
      try {
        const { signInWithEmailAndPassword, auth } = await loadAuthClients();
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        await loadFirebaseProfile(cred.user.uid);
      } catch (err) {
        const msg = mapFirebaseAuthError(err);
        setAuthError(msg);
        throw new Error(msg, { cause: err });
      } finally {
        setLoading(false);
      }
    },
    [loadFirebaseProfile],
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    try {
      const { sendPasswordResetEmail, auth } = await loadAuthClients();
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err), { cause: err });
    }
  }, []);

  const refreshMemberships = useCallback(async () => {
    if (!firebaseEnabled || !admin) return;
    await loadFirebaseProfile(admin.uid);
  }, [firebaseEnabled, admin, loadFirebaseProfile]);

  const logout = useCallback(async () => {
    setAuthError(null);
    if (firebaseEnabled) {
      const { signOut, auth } = await loadAuthClients();
      await signOut(auth);
    }
    setUser(null);
    setAdmin(null);
    setMemberships([]);
    try {
      window.sessionStorage.clear();
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [firebaseEnabled]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const isPlatformOwner = Boolean(admin?.active && admin.isPlatformOwner);

  const getDatasetRole = useCallback(
    (datasetId: string): ScopedAdminRole | null => {
      if (!admin || !admin.active) return null;
      if (admin.isPlatformOwner) return 'owner';
      const match = memberships.find((m) => m.datasetId === datasetId && m.active);
      return match ? match.role : null;
    },
    [admin, memberships],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      admin,
      memberships,
      loading,
      authError,
      isFirebaseEnabled: firebaseEnabled,
      isPlatformOwner,
      devFakeAuthAvailable,
      getDatasetRole,
      ensureAuthListener,
      loginAsDevUser,
      loginWithEmail,
      sendPasswordReset,
      clearAuthError,
      refreshMemberships,
      logout,
    }),
    [
      user,
      admin,
      memberships,
      loading,
      authError,
      firebaseEnabled,
      isPlatformOwner,
      devFakeAuthAvailable,
      getDatasetRole,
      ensureAuthListener,
      loginAsDevUser,
      loginWithEmail,
      sendPasswordReset,
      clearAuthError,
      refreshMemberships,
      logout,
    ],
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
