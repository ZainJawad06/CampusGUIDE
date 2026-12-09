import type { TimePair } from '../../data/types';

export interface TimingParseResult {
  intervals: TimePair[];
  errors: string[];
  warnings: string[];
}

const TIME_INPUT_REGEX = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/;
const STRICT_HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export function toMinutes(hhmm: string): number {
  const [hStr = '0', mStr = '0'] = hhmm.split(':');
  return Number(hStr) * 60 + Number(mStr);
}

export function normalizeTimeToken(raw: string): string | null {
  const trimmed = raw.trim();
  const match = TIME_INPUT_REGEX.exec(trimmed);
  if (!match) return null;

  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = match[3] !== undefined ? Number(match[3]) : 0;

  if (
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    !Number.isInteger(second) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second > 59
  ) {
    return null;
  }

  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function computeIntervalSpanMinutes(open: string, close: string): number {
  const start = toMinutes(open);
  const end = toMinutes(close);
  if (end > start) return end - start;
  if (end < start) return 24 * 60 - start + end;
  return 0;
}

export function validateDayIntervals(intervals: readonly TimePair[]): {
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  const ranges: Array<{ start: number; end: number; raw: string }> = [];

  for (const [open, close] of intervals) {
    if (!STRICT_HHMM_REGEX.test(open) || !STRICT_HHMM_REGEX.test(close)) {
      errors.push(`Invalid HH:MM time in interval "${open}-${close}"`);
      continue;
    }

    if (open === close) {
      errors.push(`opening and closing time cannot be equal ("${open}-${close}")`);
      continue;
    }

    const start = toMinutes(open);
    const end = toMinutes(close);

    if (end < start) {
      const spanMinutes = 24 * 60 - start + end;
      if (spanMinutes >= 16 * 60) {
        errors.push(`closing time before opening time ("${open}-${close}")`);
        continue;
      }
      if (!(open >= '18:00' && close <= '06:00')) {
        warnings.push(`possible midnight crossing; verify closing time ("${open}-${close}")`);
      }
      // Split midnight-crossing interval into [start, 1440) for same-day overlap checks
      ranges.push({ start, end: 24 * 60, raw: `${open}-${close}` });
    } else {
      ranges.push({ start, end, raw: `${open}-${close}` });
    }
  }

  // Sort by start time and check for overlaps
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    if (prev && curr && curr.start < prev.end) {
      errors.push(`overlapping intervals ("${prev.raw}" and "${curr.raw}")`);
    }
  }

  return { errors, warnings };
}

export function parseTimingCell(raw: string): TimingParseResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { intervals: [], errors: [], warnings: [] };
  }

  const lower = trimmed.toLowerCase();
  if (lower === 'closed') {
    return { intervals: [], errors: [], warnings: [] };
  }
  if (lower === '24h') {
    return { intervals: [['00:00', '23:59']], errors: [], warnings: [] };
  }

  const parts = trimmed
    .split(';')
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  if (parts.length === 0) {
    return { intervals: [], errors: [], warnings: [] };
  }

  const intervals: TimePair[] = [];
  const errors: string[] = [];

  for (const part of parts) {
    const dashIndex = part.indexOf('-');
    if (dashIndex === -1) {
      errors.push(`invalid timing interval "${part}" (expected HH:mm-HH:mm)`);
      continue;
    }
    const rawOpen = part.slice(0, dashIndex);
    const rawClose = part.slice(dashIndex + 1);
    if (rawClose.includes('-')) {
      errors.push(`invalid timing interval "${part}" (expected HH:mm-HH:mm)`);
      continue;
    }

    const open = normalizeTimeToken(rawOpen);
    const close = normalizeTimeToken(rawClose);
    if (!open || !close) {
      errors.push(`invalid time format in "${part}" (expected HH:mm-HH:mm)`);
      continue;
    }

    intervals.push([open, close]);
  }

  const checked = validateDayIntervals(intervals);
  return {
    intervals,
    errors: [...errors, ...checked.errors],
    warnings: checked.warnings,
  };
}

export function formatTimingCell(intervals: readonly TimePair[]): string {
  if (intervals.length === 0) {
    return '';
  }
  if (
    intervals.length === 1 &&
    intervals[0]?.[0] === '00:00' &&
    intervals[0]?.[1] === '23:59'
  ) {
    return '24h';
  }
  return intervals.map(([open, close]) => `${open}-${close}`).join(';');
}
