import type { AdminUser } from '../data/types';

export interface AuthEnv {
  PROD?: boolean;
  VITE_DEV_FAKE_AUTH?: string;
}

export function isDevFakeAuthEnabled(
  env: AuthEnv = {
    PROD: import.meta.env.PROD,
    VITE_DEV_FAKE_AUTH: import.meta.env.VITE_DEV_FAKE_AUTH,
  },
): boolean {
  if (env.PROD) {
    return false;
  }
  return env.VITE_DEV_FAKE_AUTH === 'true';
}

export function assertDevFakeAuthAllowed(
  env: AuthEnv = {
    PROD: import.meta.env.PROD,
    VITE_DEV_FAKE_AUTH: import.meta.env.VITE_DEV_FAKE_AUTH,
  },
): void {
  if (!isDevFakeAuthEnabled(env)) {
    throw new Error('Development fake login is disabled.');
  }
}

export function canAccessAdmin(user: AdminUser | null): boolean {
  return Boolean(user && user.active);
}

export function canAccessDataset(user: AdminUser | null, datasetId: string): boolean {
  if (!canAccessAdmin(user) || !user) {
    return false;
  }
  if (user.role === 'owner') {
    return true;
  }
  return user.datasetIds.includes(datasetId);
}

export function canPublishDataset(user: AdminUser | null, datasetId: string): boolean {
  if (!canAccessDataset(user, datasetId) || !user) {
    return false;
  }
  return user.role === 'owner' || user.role === 'supervisor';
}
