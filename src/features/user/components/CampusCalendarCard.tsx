import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { getIndiaDateParts } from '../../../lib/hours';
import { getLanguageMeta, type LanguageCode } from '../../../i18n/languages';

export interface CampusCalendarCardProps {
  nowDate: Date;
  language: LanguageCode;
  languageTo: string;
  languageLabel: string;
}

/**
 * Minimalist monthly calendar card inspired by the reference dashboard,
 * computing the live India (Asia/Kolkata) month layout and highlighting today.
 */
export function CampusCalendarCard({
  nowDate,
  language,
  languageTo,
  languageLabel,
}: CampusCalendarCardProps) {
  const parts = useMemo(() => getIndiaDateParts(nowDate), [nowDate]);
  const langMeta = getLanguageMeta(language);

  const monthHeading = useMemo(() => {
    try {
      const locale = language === 'en' ? 'en-US' : `${language}-IN`;
      return new Intl.DateTimeFormat(locale, {
        timeZone: 'Asia/Kolkata',
        month: 'long',
        year: 'numeric',
      }).format(nowDate);
    } catch {
      return `${parts.month}/${parts.year}`;
    }
  }, [nowDate, language, parts.month, parts.year]);

  const calendarCells = useMemo(() => {
    const firstDayUtc = new Date(Date.UTC(parts.year, parts.month - 1, 1));
    const daysInMonth = new Date(Date.UTC(parts.year, parts.month, 0)).getUTCDate();
    // Monday-first grid offset (0 = Mon ... 6 = Sun)
    const jsDay = firstDayUtc.getUTCDay();
    const startOffset = (jsDay + 6) % 7;

    const cells: Array<{ key: string; day: number | null; isToday: boolean }> = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ key: `pad-${i}`, day: null, isToday: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        key: `day-${d}`,
        day: d,
        isToday: d === parts.day,
      });
    }
    return cells;
  }, [parts.year, parts.month, parts.day]);

  return (
    <section
      aria-label={monthHeading}
      className="pi-card flex h-full flex-col justify-between gap-3"
    >
      <div className="flex items-start justify-between gap-2">
        <h2 lang={language} className="pi-card-title text-[17px]">
          {monthHeading}
        </h2>
        <Link
          to={languageTo}
          className="inline-flex min-h-[32px] items-center rounded-lg border border-[var(--paper-edge)] bg-[var(--paper-soft)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--ink)] no-underline transition-colors hover:border-[var(--espresso)]"
          aria-label={`${languageLabel}: ${langMeta.nativeLabel}`}
        >
          {langMeta.nativeLabel}
        </Link>
      </div>

      <div className="grid grid-cols-7 gap-1.5" aria-hidden="true">
        {calendarCells.map((cell) => {
          if (cell.day === null) {
            return <span key={cell.key} className="aspect-square w-full" />;
          }
          return (
            <span
              key={cell.key}
              className={`pi-tabular flex aspect-square w-full items-center justify-center rounded-[7px] text-[11px] font-semibold transition-colors ${
                cell.isToday
                  ? 'border-2 border-[var(--espresso)] bg-[var(--paper-card)] text-[var(--ink)] shadow-xs'
                  : 'bg-[var(--paper-warm)] text-[var(--ink-muted)]/75'
              }`}
            >
              {cell.day}
            </span>
          );
        })}
      </div>
    </section>
  );
}
