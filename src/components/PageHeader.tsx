import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrassChevron } from './artefacts';

export interface PageHeaderProps {
  /** Back navigation target URL or click callback. */
  backTo?: string;
  onBack?: () => void;
  backLabel?: string;
  /** Optional small terracotta mono kicker above or below headline. */
  kicker?: string;
  /** Main serif headline or page title. */
  title: string;
  /** Optional subtitle below title (e.g. terracotta where-line). */
  subtitle?: string;
  /** Right-aligned header action slot (e.g. close button, magnifier/calendar). */
  rightSlot?: ReactNode;
  /** Render headline in lowercase style for English editorial tone. */
  lowercaseTitle?: boolean;
  titleId?: string;
  lang?: string;
  className?: string;
}

/**
 * Navy linen editorial header with optional brass back chevron, serif headline,
 * terracotta mono kicker/subtitle, and right-aligned utility slot.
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
    <header className={`space-y-2 pb-4 ${className}`}>
      {(backTo || onBack || rightSlot) && (
        <div className="flex items-center justify-between gap-2">
          <div>
            {backTo ? (
              <Link
                to={backTo}
                aria-label={backLabel}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full -ml-2 hover:bg-white/10"
              >
                <BrassChevron size={24} />
              </Link>
            ) : onBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label={backLabel}
                className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border-none bg-transparent -ml-2 hover:bg-white/10"
              >
                <BrassChevron size={24} />
              </button>
            ) : null}
          </div>
          {rightSlot ? <div className="flex items-center gap-1">{rightSlot}</div> : null}
        </div>
      )}

      {kicker ? (
        <p lang={lang} className="pi-date-line pi-en-upper-date break-words">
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
        <p lang={lang} className="pi-date-line pi-en-upper-date pt-0.5 break-words">
          {subtitle}
        </p>
      ) : null}
    </header>
  );
}
