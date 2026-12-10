import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrassChevron } from './artefacts';

export interface PageHeaderProps {
  /** Back navigation target URL or click callback. */
  backTo?: string;
  onBack?: () => void;
  backLabel?: string;
  /** Optional small terracotta kicker above headline. */
  kicker?: string;
  /** Main page headline. */
  title: string;
  /** Optional subtitle below title. */
  subtitle?: string;
  /** Right-aligned header action slot. */
  rightSlot?: ReactNode;
  /** Render headline with editorial lowercase class when applicable. */
  lowercaseTitle?: boolean;
  titleId?: string;
  lang?: string;
  className?: string;
}

/**
 * Editorial page header with subtle pill back button, crisp display title,
 * and muted subtitle/kicker.
 */
export function PageHeader({
  backTo,
  onBack,
  backLabel = 'Back',
  kicker,
  title,
  subtitle,
  rightSlot,
  lowercaseTitle = false,
  titleId,
  lang,
  className = '',
}: PageHeaderProps) {
  return (
    <header className={`space-y-2 pb-5 ${className}`}>
      {(backTo || onBack || rightSlot) && (
        <div className="flex items-center justify-between gap-2 pb-1">
          <div>
            {backTo ? (
              <Link
                to={backTo}
                aria-label={backLabel}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--paper-edge)] bg-[var(--paper)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--ink)] no-underline transition-colors hover:border-[var(--espresso)]"
              >
                <BrassChevron size={16} />
                <span className="hidden sm:inline">{backLabel}</span>
              </Link>
            ) : onBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label={backLabel}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--paper-edge)] bg-[var(--paper)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--ink)] transition-colors hover:border-[var(--espresso)]"
              >
                <BrassChevron size={16} />
                <span className="hidden sm:inline">{backLabel}</span>
              </button>
            ) : null}
          </div>
          {rightSlot ? <div className="flex items-center gap-2">{rightSlot}</div> : null}
        </div>
      )}

      {kicker ? (
        <p lang={lang} className="text-[12.5px] font-semibold text-[var(--terracotta-ink)] break-words">
          {kicker}
        </p>
      ) : null}

      <h1
        id={titleId}
        lang={lang}
        className={`pi-headline break-words ${lowercaseTitle ? 'pi-en-lower' : ''}`}
      >
        {title}
      </h1>

      {subtitle ? (
        <p lang={lang} className="pi-date-line pt-0.5 break-words">
          {subtitle}
        </p>
      ) : null}
    </header>
  );
}
