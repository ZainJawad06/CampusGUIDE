import { useCallback, useState } from 'react';
import { USER_ROLES, type UserRole } from '../../../data/schemas';
import { getSavedLanguagePreference } from '../../../i18n';
import { isSupportedLanguage, type LanguageCode } from '../../../i18n/languages';

const LANG_PROMPTED_KEY = 'cg.langPrompted';

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

function safeRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export function isValidUserRole(val: string | null | undefined): val is UserRole {
  return typeof val === 'string' && (USER_ROLES as readonly string[]).includes(val);
}

/**
 * Checks whether the one-time first-run language chooser should be shown.
 * On QR location cards (`isQrLanding = true`), respects browser language if supported first.
 */
export function shouldShowLanguageChooser(
  enabledLanguages: readonly LanguageCode[],
  isQrLanding: boolean,
  searchStr: string = '',
): boolean {
  if (enabledLanguages.length <= 1) return false;

  const params = new URLSearchParams(searchStr);
  if (params.get('autostart') === '1') return false;

  if (getSavedLanguagePreference()) return false;
  if (safeGet(LANG_PROMPTED_KEY) === '1') return false;

  if (isQrLanding && typeof navigator !== 'undefined') {
    const candidates = navigator.languages?.length
      ? navigator.languages
      : navigator.language
        ? [navigator.language]
        : [];
    for (const c of candidates) {
      const base = c.toLowerCase().split('-')[0];
      if (base && isSupportedLanguage(base) && enabledLanguages.includes(base)) {
        return false;
      }
    }
  }

  return true;
}

export function markLanguagePrompted(): void {
  safeSet(LANG_PROMPTED_KEY, '1');
}

export function getSavedRole(datasetId: string): UserRole | null {
  const raw = safeGet(`cg.role.${datasetId}`);
  return isValidUserRole(raw) ? raw : null;
}

export function saveRole(datasetId: string, role: UserRole): void {
  safeSet(`cg.role.${datasetId}`, role);
}

function readStringArray(storageKey: string | null): string[] {
  if (!storageKey) return [];
  const raw = safeGet(storageKey);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * Manages persisted checklist ticks per dataset and role in localStorage.
 */
export function useChecklistTicks(datasetId: string, role: UserRole | null) {
  const storageKey = role ? `cg.checklist.${datasetId}.${role}` : null;
  const [cache, setCache] = useState<Record<string, string[]>>(() =>
    storageKey ? { [storageKey]: readStringArray(storageKey) } : {},
  );

  const tickedIds = storageKey
    ? (cache[storageKey] ?? readStringArray(storageKey))
    : [];

  const toggleTick = useCallback(
    (stepKey: string) => {
      if (!storageKey) return;
      setCache((prev) => {
        const current = prev[storageKey] ?? readStringArray(storageKey);
        const next = current.includes(stepKey)
          ? current.filter((id) => id !== stepKey)
          : [...current, stepKey];
        safeSet(storageKey, JSON.stringify(next));
        return { ...prev, [storageKey]: next };
      });
    },
    [storageKey],
  );

  const resetTicks = useCallback(() => {
    if (!storageKey) return;
    safeRemove(storageKey);
    setCache((prev) => ({ ...prev, [storageKey]: [] }));
  }, [storageKey]);

  return { tickedIds, toggleTick, resetTicks };
}

/**
 * Manages local interactive "packed" ticks for What-to-Carry documents inside the checklist.
 */
export function usePackedTicks(datasetId: string, role: UserRole | null) {
  const storageKey = role ? `cg.packed.${datasetId}.${role}` : null;
  const [cache, setCache] = useState<Record<string, string[]>>(() =>
    storageKey ? { [storageKey]: readStringArray(storageKey) } : {},
  );

  const packedKeys = storageKey
    ? (cache[storageKey] ?? readStringArray(storageKey))
    : [];

  const togglePacked = useCallback(
    (key: string) => {
      if (!storageKey) return;
      setCache((prev) => {
        const current = prev[storageKey] ?? readStringArray(storageKey);
        const next = current.includes(key)
          ? current.filter((k) => k !== key)
          : [...current, key];
        safeSet(storageKey, JSON.stringify(next));
        return { ...prev, [storageKey]: next };
      });
    },
    [storageKey],
  );

  const resetPacked = useCallback(() => {
    if (!storageKey) return;
    safeRemove(storageKey);
    setCache((prev) => ({ ...prev, [storageKey]: [] }));
  }, [storageKey]);

  return { packedKeys, togglePacked, resetPacked };
}
