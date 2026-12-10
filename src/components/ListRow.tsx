import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export interface ListRowProps {
  /** Left thumbnail slot (e.g. CategoryThumb). */
  leading?: ReactNode;
  /** Metadata / where-line with clean typographic separator. */
  meta?: ReactNode;
  /** Primary title / body line. */
  title: ReactNode;
  /** Optional unboxed category/tag label. */
  tag?: ReactNode;
  /** Right-aligned status badge or trailing element. */
  trailing?: ReactNode;
  /** Optional navigation route. */
  to?: string;
  /** Optional click handler if rendered as a button. */
  onClick?: () => void;
  /** Highlights top recommendation cleanly. */
  featured?: boolean;
  className?: string;
  lang?: string;
}

/**
 * Tactile timeline-style row item (clean rounded card inside the oat-cream bento panel)
 * with unboxed metadata separators and crisp status badge.
 */
export function ListRow({
  leading,
  meta,
  title,
  tag,
  trailing,
  to,
  onClick,
  featured = false,
  className = '',
  lang,
}: ListRowProps) {
  const content = (
    <>
      {leading ? <div className="shrink-0">{leading}</div> : null}

      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center justify-between gap-2">
          <div
            lang={lang}
            className="pi-row-title min-w-0 flex-1 break-words"
          >
            {title}
          </div>

          {trailing ? <div className="shrink-0 text-right">{trailing}</div> : null}
        </div>

        {(meta || tag) ? (
          <div className="pi-row-meta flex flex-wrap items-center gap-1.5 break-words" lang={lang}>
            {meta ? <span>{meta}</span> : null}
            {meta && tag ? <span aria-hidden="true">·</span> : null}
            {tag ? <span className="pi-tag">{tag}</span> : null}
          </div>
        ) : null}
      </div>
    </>
  );

  const classes = `pi-list-row ${featured ? 'pi-list-row--featured' : ''} ${className}`;

  if (to) {
    return (
      <Link to={to} className={`${classes} focus-visible:rounded-[14px]`}>
        {content}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${classes} w-full cursor-pointer text-left focus-visible:rounded-[14px]`}
      >
        {content}
      </button>
    );
  }

  return <div className={classes}>{content}</div>;
}
