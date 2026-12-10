import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../../data/provider';
import type { LanguageCode } from '../../../i18n/languages';
import { CAMPUS_TIMEZONE, formatTimeOfDay, type OpenStatus } from '../../../lib/hours';

const LOCALE_BY_LANG: Record<LanguageCode, string> = {
  en: 'en-IN',
  kn: 'kn-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  te: 'te-IN',
};

/**
 * Translation hook for user portal screens.
 * Resolves keys from react-i18next (with English fallback configured in src/i18n/index.ts).
 */
export function useUserT() {
  const { t } = useTranslation();
  const { language } = useLanguage();

  const ut = useCallback(
    (key: string, params?: Record<string, string | number>): string => {
      return String(t(key, params as Record<string, unknown>));
    },
    [t],
  );

  const utList = useCallback(
    (key: string): string[] => {
      const value = t(key, { returnObjects: true });
      return Array.isArray(value) ? value.map(String) : [];
    },
    [t],
  );

  return { ut, utList, language, locale: LOCALE_BY_LANG[language] };
}

/**
 * Formats an OpenStatus object into a concise localized stamp label.
 */
export function formatStatusLabel(
  status: OpenStatus,
  ut: (key: string, params?: Record<string, string | number>) => string,
  language: LanguageCode,
  variant: 'compact' | 'caption' = 'compact',
): string {
  const locale = LOCALE_BY_LANG[language];

  if (status.state === 'no_timings') {
    return ut('portal.status.noTimings');
  }

  if (status.state === 'open') {
    if (status.open24x7) {
      return ut('portal.status.open24x7');
    }
    if (variant === 'caption' && status.closesAt) {
      return ut('portal.status.openUntil', {
        time: formatTimeOfDay(status.closesAt, locale),
      });
    }
    return ut('portal.status.open');
  }

  if (status.state === 'closing_soon') {
    if (status.minutesLeft !== undefined && status.minutesLeft <= 45) {
      return ut('portal.status.closingSoonMin', { mins: status.minutesLeft });
    }
    if (status.closesAt) {
      return ut('portal.status.closingSoon', {
        time: formatTimeOfDay(status.closesAt, locale),
      });
    }
    return ut('portal.status.open');
  }

  if (status.state === 'override_closed') {
    return ut('portal.status.overrideClosed');
  }

  // Closed
  if (variant === 'caption' && status.nextOpen) {
    const time = formatTimeOfDay(status.nextOpen.time, locale);
    if (status.nextOpen.when === 'today') {
      return ut('portal.status.closedNextToday', { time });
    }
    if (status.nextOpen.when === 'tomorrow') {
      return ut('portal.status.closedNextTomorrow', { time });
    }
    if (status.nextOpen.day) {
      return ut('portal.status.closedNextWeekday', {
        day: ut(`portal.weekdays.${status.nextOpen.day}`),
        time,
      });
    }
  }

  return ut('portal.status.closed');
}

/**
 * Formats today's date in Asia/Kolkata for the header terracotta date line (e.g. WEDNESDAY, 9 DECEMBER).
 */
export function formatIndiaDateLine(now: Date, language: LanguageCode): string {
  const locale = LOCALE_BY_LANG[language];
  return new Intl.DateTimeFormat(locale, {
    timeZone: CAMPUS_TIMEZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now);
}

/**
 * Formats short month label in Asia/Kolkata for the TearCalendar icon.
 */
export function formatIndiaShortMonth(now: Date, language: LanguageCode): string {
  const locale = LOCALE_BY_LANG[language];
  return new Intl.DateTimeFormat(locale, {
    timeZone: CAMPUS_TIMEZONE,
    month: 'short',
  })
    .format(now)
    .toUpperCase();
}

/**
 * Formats an ISO timestamp into a short localized verification date (e.g. 8 Dec).
 */
export function formatShortDate(iso: string | undefined, language: LanguageCode): string {
  if (!iso) return '';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat(LOCALE_BY_LANG[language], {
    timeZone: CAMPUS_TIMEZONE,
    day: 'numeric',
    month: 'short',
  }).format(parsed);
}
