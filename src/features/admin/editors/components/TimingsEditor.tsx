import { useEffect, useRef } from 'react';
import type { TimePair, Timings } from '../../../../data/types';
import {
  formatTimingCell,
  parseTimingCell,
  validateDayIntervals,
} from '../../../../lib/csv/timingGrammar';

const WEEKDAYS: Array<{ key: keyof Timings['weekly']; label: string }> = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' },
];

export interface DayTimingsRowProps {
  label: string;
  intervals: readonly TimePair[];
  disabled?: boolean;
  onChange: (next: TimePair[]) => void;
}

export function DayTimingsRow({
  label,
  intervals,
  disabled = false,
  onChange,
}: DayTimingsRowProps) {
  const checked = validateDayIntervals(intervals);
  const cellPreview = formatTimingCell(intervals);

  const setPreset = (preset: 'closed' | '24h' | 'standard') => {
    if (preset === 'closed') onChange([]);
    else if (preset === '24h') onChange([['00:00', '23:59']]);
    else onChange([['09:00', '17:00']]);
  };

  const addInterval = () => {
    onChange([...intervals, ['09:00', '17:00']]);
  };

  const updateInterval = (idx: number, pos: 0 | 1, val: string) => {
    const next = intervals.map((pair, i) => {
      if (i !== idx) return pair;
      return pos === 0 ? ([val, pair[1]] as TimePair) : ([pair[0], val] as TimePair);
    });
    onChange(next);
  };

  const removeInterval = (idx: number) => {
    onChange(intervals.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-1.5 rounded border border-border bg-surface p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-24 text-xs font-semibold text-text">{label}</span>
          <code className="text-[11px] text-text-muted">{cellPreview || 'closed'}</code>
        </div>

        {!disabled && (
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setPreset('closed')}
              className="rounded border border-border px-2 py-0.5 text-xs hover:bg-surface-muted"
            >
              Closed
            </button>
            <button
              type="button"
              onClick={() => setPreset('24h')}
              className="rounded border border-border px-2 py-0.5 text-xs hover:bg-surface-muted"
            >
              24h
            </button>
            <button
              type="button"
              onClick={addInterval}
              className="rounded border border-primary/40 px-2 py-0.5 text-xs font-medium text-primary hover:bg-blue-50"
            >
              + Interval
            </button>
          </div>
        )}
      </div>

      {intervals.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {intervals.map(([open, close], idx) => (
            <div
              key={idx}
              className="inline-flex items-center gap-1 rounded bg-surface-muted px-2 py-1"
            >
              <input
                type="text"
                disabled={disabled}
                value={open}
                onChange={(e) => updateInterval(idx, 0, e.target.value)}
                placeholder="09:00"
                aria-label={`${label} interval ${idx + 1} open`}
                className="w-16 rounded border border-border bg-surface px-1.5 py-0.5 text-xs"
              />
              <span className="text-xs text-text-muted">–</span>
              <input
                type="text"
                disabled={disabled}
                value={close}
                onChange={(e) => updateInterval(idx, 1, e.target.value)}
                placeholder="17:00"
                aria-label={`${label} interval ${idx + 1} close`}
                className="w-16 rounded border border-border bg-surface px-1.5 py-0.5 text-xs"
              />
              {!disabled && (
                <button
                  type="button"
                  onClick={() => removeInterval(idx)}
                  className="ml-1 text-xs font-bold text-danger"
                  aria-label={`Remove ${label} interval ${idx + 1}`}
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {!disabled && (
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="Quick grammar (e.g. 09:00-13:00;14:00-17:30 or closed or 24h)"
            defaultValue=""
            onBlur={(e) => {
              const raw = e.target.value.trim();
              if (!raw) return;
              const parsed = parseTimingCell(raw);
              if (parsed.errors.length === 0) {
                onChange(parsed.intervals);
                e.target.value = '';
              }
            }}
            className="w-full rounded border border-border/70 bg-surface-muted px-2 py-1 text-[11px] text-text"
          />
        </div>
      )}

      {checked.errors.map((err, i) => (
        <p key={i} className="text-xs text-danger">
          {err}
        </p>
      ))}
      {checked.warnings.map((warn, i) => (
        <p key={i} className="text-xs text-warning">
          {warn}
        </p>
      ))}
    </div>
  );
}

export interface TimingsEditorProps {
  open24x7: boolean;
  timings: Timings;
  recordKey?: string;
  onChange: (next: { open24x7: boolean; timings: Timings }) => void;
}

export function TimingsEditor({ open24x7, timings, recordKey, onChange }: TimingsEditorProps) {
  const savedTimingsRef = useRef<Timings | null>(null);

  useEffect(() => {
    savedTimingsRef.current = null;
  }, [recordKey]);

  const toggle24x7 = (checked: boolean) => {
    if (checked) {
      savedTimingsRef.current = structuredClone(timings);
      const full: TimePair[] = [['00:00', '23:59']];
      onChange({
        open24x7: true,
        timings: {
          weekly: {
            mon: full,
            tue: full,
            wed: full,
            thu: full,
            fri: full,
            sat: full,
            sun: full,
          },
        },
      });
    } else {
      const restored = savedTimingsRef.current ?? timings;
      savedTimingsRef.current = null;
      onChange({ open24x7: false, timings: restored });
    }
  };

  const updateDay = (day: keyof Timings['weekly'], intervals: TimePair[]) => {
    onChange({
      open24x7,
      timings: {
        weekly: {
          ...timings.weekly,
          [day]: intervals,
        },
      },
    });
  };

  const copyMondayTo = (targets: Array<keyof Timings['weekly']>) => {
    const mon = timings.weekly.mon;
    const nextWeekly = { ...timings.weekly };
    for (const day of targets) {
      nextWeekly[day] = mon.map(([a, b]) => [a, b] as TimePair);
    }
    onChange({ open24x7, timings: { weekly: nextWeekly } });
  };

  return (
    <div className="space-y-3 rounded-md border border-border bg-surface-muted p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="inline-flex items-center gap-2 text-sm font-semibold text-text">
          <input
            type="checkbox"
            checked={open24x7}
            onChange={(e) => toggle24x7(e.target.checked)}
          />
          <span>Open 24x7</span>
        </label>

        {!open24x7 && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => copyMondayTo(['tue', 'wed', 'thu', 'fri'])}
              className="rounded border border-border bg-surface px-2.5 py-1 text-xs font-medium hover:bg-surface-muted"
            >
              Copy Mon → Tue–Fri
            </button>
            <button
              type="button"
              onClick={() => copyMondayTo(['tue', 'wed', 'thu', 'fri', 'sat', 'sun'])}
              className="rounded border border-border bg-surface px-2.5 py-1 text-xs font-medium hover:bg-surface-muted"
            >
              Copy Mon → All Weekdays
            </button>
          </div>
        )}
      </div>

      <div className="space-y-2">
        {WEEKDAYS.map((d) => (
          <DayTimingsRow
            key={d.key}
            label={d.label}
            intervals={timings.weekly[d.key]}
            disabled={open24x7}
            onChange={(next) => updateDay(d.key, next)}
          />
        ))}
      </div>
    </div>
  );
}
