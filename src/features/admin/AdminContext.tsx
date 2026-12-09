import { useAuth, type AuthContextValue, type ScopedAdminRole } from '../../app/auth';

export type AdminContextValue = AuthContextValue;

export function useAdminContext(): AdminContextValue {
  return useAuth();
}

export function roleMeetsMinimum(
  actual: ScopedAdminRole | null,
  min: 'editor' | 'supervisor' | 'owner',
): boolean {
  if (!actual) return false;
  if (actual === 'owner') return true;
  if (min === 'owner') return false;
  if (min === 'supervisor') return actual === 'supervisor';
  return actual === 'editor' || actual === 'supervisor';
}
