import { Link } from 'react-router-dom';
import type { LanguageCode } from '../../../i18n/languages';

export interface CampusPulseCardProps {
  openCount: number;
  totalCount: number;
  checklistDone?: number;
  checklistTotal?: number;
  statusLine: string;
  privacyTo: string;
  privacyLabel: string;
  language: LanguageCode;
}

function ProgressRing({
  percent,
  color,
  caption,
  icon,
}: {
  percent: number;
  color: string;
  caption: string;
  icon: 'open' | 'checklist';
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = 34;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative flex h-[86px] w-[86px] items-center justify-center">
        <svg viewBox="0 0 84 84" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle
            cx="42"
            cy="42"
            r={r}
            fill="none"
            stroke="var(--paper-edge)"
            strokeWidth="6"
          />
          <circle
            cx="42"
            cy="42"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          {icon === 'open' ? (
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M3 8.5L6.2 11.5L13 4.5"
                stroke={color}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <circle cx="8" cy="8" r="5" stroke={color} strokeWidth="1.8" />
              <path d="M8 5.2V8.2L10 9.5" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          )}
          <span className="pi-tabular text-[17px] font-bold leading-tight text-[var(--ink)]">
            {clamped}%
          </span>
        </div>
      </div>
      <span className="text-[11.5px] font-medium text-[var(--ink-muted)]">{caption}</span>
    </div>
  );
}

/**
 * Live Campus Snapshot card with dual radial rings (Open Now % and Checklist/Hours %).
 */
export function CampusPulseCard({
  openCount,
  totalCount,
  checklistDone,
  checklistTotal,
  statusLine,
  privacyTo,
  privacyLabel,
  language,
}: CampusPulseCardProps) {
  const openPct = totalCount > 0 ? Math.round((openCount / totalCount) * 100) : 0;
  const hasChecklist = typeof checklistTotal === 'number' && checklistTotal > 0;
  const secondaryPct = hasChecklist
    ? Math.round(((checklistDone ?? 0) / checklistTotal) * 100)
    : Math.max(0, 100 - openPct);
  const secondaryCaption = hasChecklist
    ? `${checklistDone ?? 0}/${checklistTotal}`
    : `${Math.max(0, totalCount - openCount)}/${totalCount}`;

  return (
    <section
      aria-label="Campus live status"
      className="pi-card flex flex-col justify-between gap-5 sm:flex-row sm:items-center"
    >
      <div className="min-w-0 flex-1 space-y-2">
        <h2 lang={language} className="pi-card-title">
          Campus Live Snapshot
        </h2>
        <p className="text-[13.5px] leading-relaxed text-[var(--ink-muted)]">
          <span className="pi-tabular font-semibold text-[var(--ink)]">
            {openCount} of {totalCount}
          </span>{' '}
          campus places are currently open or wrapping up for the day.
          {hasChecklist ? (
            <>
              {' '}
              Your first-day checklist is{' '}
              <span className="pi-tabular font-semibold text-[var(--ink)]">
                {secondaryPct}% complete
              </span>
              .
            </>
          ) : null}
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1 text-[12px] text-[var(--ink-muted)]">
          <span aria-live="polite">{statusLine}</span>
          <span aria-hidden="true">·</span>
          <Link
            to={privacyTo}
            className="inline-flex min-h-[36px] items-center font-semibold text-[var(--espresso)] underline underline-offset-2"
          >
            {privacyLabel}
          </Link>
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-around gap-5 sm:justify-end">
        <ProgressRing
          percent={openPct}
          color="var(--olive)"
          caption={`${openCount}/${totalCount} open`}
          icon="open"
        />
        <ProgressRing
          percent={secondaryPct}
          color="var(--terracotta)"
          caption={hasChecklist ? `${secondaryCaption} steps` : `${secondaryCaption} closed`}
          icon="checklist"
        />
      </div>
    </section>
  );
}
