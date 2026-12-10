import { useEffect, useState } from 'react';
import type { L10n, Location, Override, TimePair } from '../../data/types';

export const CAMPUS_TIMEZONE = 'Asia/Kolkata';

export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export type OpenStatusState =
  | 'open'
  | 'closing_soon'
  | 'closed'
  | 'override_closed'
  | 'no_timings';

export interface NextOpenInfo {
  when: 'today' | 'tomorrow' | 'weekday';
  day?: DayKey;
  /** Canonical 24-hour HH:MM string; format for display via formatTimeOfDay. */
  time: string;
}

export interface OpenStatus {
  state: OpenStatusState;
  /** Canonical 24-hour HH:MM string when currently open or closing_soon. */
  closesAt?: string;
  /** Minutes remaining until closing when currently open or closing_soon. */
  minutesLeft?: number;
  /** Next upcoming opening slot when closed or override_closed. */
  nextOpen?: NextOpenInfo;
  /** Localized reason from a matching override, if any. */
  reason?: L10n;
  /** True when the location is open 24x7 without an active override. */
  open24x7?: boolean;
}

export interface IndiaDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  weekday: DayKey;
  dateStr: string; // YYYY-MM-DD
}

const DAY_KEYS: readonly DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

const WEEKDAY_SHORT_MAP: Record<string, DayKey> = {
  Mon: 'mon',
  Tue: 'tue',
  Wed: 'wed',
  Thu: 'thu',
  Fri: 'fri',
  Sat: 'sat',
  Sun: 'sun',
};

const CLOSING_SOON_THRESHOLD_MINUTES = 60;

const indiaPartsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: CAMPUS_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  weekday: 'short',
  hourCycle: 'h23',
});

export function getIndiaDateParts(now: Date = new Date()): IndiaDateParts {
  const parts = indiaPartsFormatter.formatToParts(now);
  let year = 2026;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let weekday: DayKey = 'mon';

  for (const part of parts) {
    if (part.type === 'year') year = Number(part.value);
    else if (part.type === 'month') month = Number(part.value);
    else if (part.type === 'day') day = Number(part.value);
    else if (part.type === 'hour') {
      const h = Number(part.value);
      hour = h === 24 ? 0 : h;
    } else if (part.type === 'minute') minute = Number(part.value);
    else if (part.type === 'weekday') {
      weekday = WEEKDAY_SHORT_MAP[part.value] ?? 'mon';
    }
  }

  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return {
    year,
    month,
    day,
    hour,
    minute,
    weekday,
    dateStr: `${year}-${mm}-${dd}`,
  };
}

function parseMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  return Number(hStr ?? 0) * 60 + Number(mStr ?? 0);
}

function addDaysToDateStr(dateStr: string, offsetDays: number): { dateStr: string; weekday: DayKey } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, (d ?? 1) + offsetDays));
  const year = utc.getUTCFullYear();
  const month = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const day = String(utc.getUTCDate()).padStart(2, '0');
  const weekday = DAY_KEYS[utc.getUTCDay()] ?? 'mon';
  return { dateStr: `${year}-${month}-${day}`, weekday };
}

function findOverrideForDate(
  locationId: string,
  dateStr: string,
  overrides: readonly Override[],
): Override | undefined {
  let allScopeMatch: Override | undefined;
  for (const ov of overrides) {
    if (ov.date !== dateStr) continue;
    if (ov.scope === locationId) {
      return ov; // Location scope takes precedence over all scope
    }
    if (ov.scope === 'all' && !allScopeMatch) {
      allScopeMatch = ov;
    }
  }
  return allScopeMatch;
}

function hasAnyWeeklyTimings(location: Location): boolean {
  const w = location.timings?.weekly;
  if (!w) return false;
  return (
    w.mon.length > 0 ||
    w.tue.length > 0 ||
    w.wed.length > 0 ||
    w.thu.length > 0 ||
    w.fri.length > 0 ||
    w.sat.length > 0 ||
    w.sun.length > 0
  );
}

function getEffectiveIntervalsForDay(
  location: Location,
  dateStr: string,
  weekday: DayKey,
  overrides: readonly Override[],
): { closedByOverride: boolean; override?: Override; intervals: readonly TimePair[] } {
  const ov = findOverrideForDate(location.id, dateStr, overrides);
  if (ov) {
    if (ov.type === 'closed') {
      return { closedByOverride: true, override: ov, intervals: [] };
    }
    return {
      closedByOverride: false,
      override: ov,
      intervals: ov.hours ?? [],
    };
  }
  if (location.open24x7) {
    return { closedByOverride: false, intervals: [['00:00', '23:59']] };
  }
  return {
    closedByOverride: false,
    intervals: location.timings?.weekly?.[weekday] ?? [],
  };
}

function findNextOpen(
  location: Location,
  overrides: readonly Override[],
  todayDateStr: string,
  nowMinutes: number,
  skipToday: boolean,
): NextOpenInfo | undefined {
  for (let offset = skipToday ? 1 : 0; offset <= 7; offset += 1) {
    const { dateStr, weekday } = addDaysToDateStr(todayDateStr, offset);
    const { closedByOverride, override, intervals } = getEffectiveIntervalsForDay(
      location,
      dateStr,
      weekday,
      overrides,
    );
    if (closedByOverride) continue;

    // 24x7 resumes at 00:00 on the next non-closed day
    if (!override && location.open24x7 && offset > 0) {
      return {
        when: offset === 1 ? 'tomorrow' : 'weekday',
        day: offset > 1 ? weekday : undefined,
        time: '00:00',
      };
    }

    const sorted = [...intervals].sort((a, b) => parseMinutes(a[0]) - parseMinutes(b[0]));
    for (const [openStr] of sorted) {
      const openMin = parseMinutes(openStr);
      if (offset === 0 && openMin <= nowMinutes) continue;
      if (offset === 0) {
        return { when: 'today', time: openStr };
      }
      if (offset === 1) {
        return { when: 'tomorrow', time: openStr };
      }
      return { when: 'weekday', day: weekday, time: openStr };
    }
  }
  return undefined;
}

function evaluateIntervalsNow(
  todayIntervals: readonly TimePair[],
  yesterdayIntervals: readonly TimePair[],
  nowMinutes: number,
): { isOpen: boolean; closesAt?: string; minutesLeft?: number } {
  // 1. Check spillover from yesterday's midnight-crossing intervals (close < open)
  for (const [openStr, closeStr] of yesterdayIntervals) {
    const openMin = parseMinutes(openStr);
    const closeMin = parseMinutes(closeStr);
    if (closeMin < openMin && nowMinutes < closeMin) {
      return {
        isOpen: true,
        closesAt: closeStr,
        minutesLeft: closeMin - nowMinutes,
      };
    }
  }

  // 2. Check today's intervals
  for (const [openStr, closeStr] of todayIntervals) {
    const openMin = parseMinutes(openStr);
    const closeMin = parseMinutes(closeStr);

    if (closeMin > openMin) {
      // Same-day interval: [open, close)
      if (nowMinutes >= openMin && nowMinutes < closeMin) {
        return {
          isOpen: true,
          closesAt: closeStr,
          minutesLeft: closeMin - nowMinutes,
        };
      }
    } else if (closeMin < openMin) {
      // Midnight-crossing interval starting today: [open, 24:00) + [00:00, close) tomorrow
      if (nowMinutes >= openMin) {
        const minutesLeft = 24 * 60 - nowMinutes + closeMin;
        return {
          isOpen: true,
          closesAt: closeStr,
          minutesLeft,
        };
      }
    }
  }

  return { isOpen: false };
}

/**
 * Computes live open/closed status strictly in Asia/Kolkata timezone.
 * Evaluation order:
 *   1. Override for today (location scope, then 'all' scope)
 *   2. open24x7
 *   3. Weekly schedule (including multi-slot lunch breaks and midnight-crossing intervals)
 */
export function getOpenStatus(
  location: Location,
  overrides: readonly Override[] = [],
  now: Date = new Date(),
): OpenStatus {
  const parts = getIndiaDateParts(now);
  const nowMinutes = parts.hour * 60 + parts.minute;

  // Step 1: Override for today (location scope -> all scope)
  const todayOverride = findOverrideForDate(location.id, parts.dateStr, overrides);
  if (todayOverride) {
    if (todayOverride.type === 'closed') {
      return {
        state: 'override_closed',
        reason: todayOverride.reason,
        nextOpen: findNextOpen(location, overrides, parts.dateStr, nowMinutes, true),
      };
    }

    // Special hours override
    const specialHours = todayOverride.hours ?? [];
    const evalResult = evaluateIntervalsNow(specialHours, [], nowMinutes);
    if (evalResult.isOpen && evalResult.minutesLeft !== undefined) {
      return {
        state:
          evalResult.minutesLeft <= CLOSING_SOON_THRESHOLD_MINUTES ? 'closing_soon' : 'open',
        closesAt: evalResult.closesAt,
        minutesLeft: evalResult.minutesLeft,
        reason: todayOverride.reason,
      };
    }

    return {
      state: 'closed',
      reason: todayOverride.reason,
      nextOpen: findNextOpen(location, overrides, parts.dateStr, nowMinutes, false),
    };
  }

  // Step 2: open24x7
  if (location.open24x7) {
    return {
      state: 'open',
      open24x7: true,
    };
  }

  // Step 3: Weekly schedule
  if (!hasAnyWeeklyTimings(location)) {
    return { state: 'no_timings' };
  }

  const yesterday = addDaysToDateStr(parts.dateStr, -1);
  const yesterdayEffective = getEffectiveIntervalsForDay(
    location,
    yesterday.dateStr,
    yesterday.weekday,
    overrides,
  );
  const todayIntervals = location.timings.weekly[parts.weekday] ?? [];

  const evalResult = evaluateIntervalsNow(
    todayIntervals,
    yesterdayEffective.closedByOverride ? [] : yesterdayEffective.intervals,
    nowMinutes,
  );

  if (evalResult.isOpen && evalResult.minutesLeft !== undefined) {
    return {
      state: evalResult.minutesLeft <= CLOSING_SOON_THRESHOLD_MINUTES ? 'closing_soon' : 'open',
      closesAt: evalResult.closesAt,
      minutesLeft: evalResult.minutesLeft,
    };
  }

  return {
    state: 'closed',
    nextOpen: findNextOpen(location, overrides, parts.dateStr, nowMinutes, false),
  };
}

/**
 * Formats a canonical HH:MM string according to the user's 12-hour or 24-hour preference.
 * When `hour12` is omitted, respects the browser/locale default.
 */
export function formatTimeOfDay(
  hhmm: string,
  locale: string = 'en-IN',
  hour12?: boolean,
): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr ?? 0);
  const m = Number(mStr ?? 0);
  // Construct a UTC date corresponding to that wall-clock time in UTC and format in UTC
  const d = new Date(Date.UTC(2026, 0, 1, h, m));
  const options: Intl.DateTimeFormatOptions = {
    timeZone: 'UTC',
    hour: 'numeric',
    minute: m === 0 && hour12 !== false ? undefined : '2-digit',
  };
  if (typeof hour12 === 'boolean') {
    options.hour12 = hour12;
  } else {
    // Detect user preference using resolvedOptions
    const resolved = new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions();
    options.hour12 = resolved.hour12;
    if (!resolved.hour12) {
      options.minute = '2-digit';
    }
  }
  return new Intl.DateTimeFormat(locale, options).format(d);
}

// ---------------------------------------------------------------------------
// Single shared 30-second campus clock (pauses when tab is hidden)
// ---------------------------------------------------------------------------
const clockListeners = new Set<() => void>();
let sharedClockMs = Date.now();
let sharedIntervalId: number | null = null;
let visibilityBound = false;

function notifyClockListeners(): void {
  sharedClockMs = Date.now();
  for (const listener of clockListeners) {
    listener();
  }
}

function startSharedInterval(): void {
  if (typeof window === 'undefined' || sharedIntervalId !== null) return;
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
  sharedIntervalId = window.setInterval(notifyClockListeners, 30_000);
}

function stopSharedInterval(): void {
  if (typeof window === 'undefined' || sharedIntervalId === null) return;
  window.clearInterval(sharedIntervalId);
  sharedIntervalId = null;
}

function handleClockVisibilityChange(): void {
  if (typeof document === 'undefined') return;
  if (document.visibilityState === 'visible') {
    notifyClockListeners();
    if (clockListeners.size > 0) {
      startSharedInterval();
    }
  } else {
    stopSharedInterval();
  }
}

/**
 * React hook returning a Date refreshed on a single shared 30-second interval
 * across all components, pausing automatically when the tab is hidden.
 */
export function useCampusNow(): Date {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const onTick = () => setNowMs(sharedClockMs);
    clockListeners.add(onTick);

    if (typeof document !== 'undefined' && !visibilityBound) {
      document.addEventListener('visibilitychange', handleClockVisibilityChange);
      visibilityBound = true;
    }

    startSharedInterval();

    return () => {
      clockListeners.delete(onTick);
      if (clockListeners.size === 0) {
        stopSharedInterval();
        if (typeof document !== 'undefined' && visibilityBound) {
          document.removeEventListener('visibilitychange', handleClockVisibilityChange);
          visibilityBound = false;
        }
      }
    };
  }, []);

  return new Date(nowMs);
}

/**
 * React hook that recomputes open status every 30 seconds via the shared campus clock.
 */
export function useOpenStatus(
  location: Location | null | undefined,
  overrides: readonly Override[] = [],
): OpenStatus {
  const now = useCampusNow();

  if (!location) {
    return { state: 'no_timings' };
  }

  return getOpenStatus(location, overrides, now);
}
