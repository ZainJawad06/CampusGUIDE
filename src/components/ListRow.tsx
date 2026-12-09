import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export interface ListRowProps {
  /** Left thumbnail slot (e.g. 52px CategoryThumb). */
  leading?: ReactNode;
  /** Top mono metadata / where-line. */
  meta?: ReactNode;
  /** Primary title / body line. */
  title: ReactNode;
  /** Optional subtitle or tag chip below title. */
  tag?: ReactNode;
  /** Right-aligned status stamp or small artefact. */
  trailing?: ReactNode;
  /** Optional navigation route. */
  to?: string;
  /** Optional click handler if rendered as a button. */
  onClick?: () => void;
  /** Highlights the top recommendation with a thin terracotta left edge and serif title. */
  featured?: boolean;
  className?: string;
  lang?: string;
}

/**
 * Paper list row matching the reference notes layout:
 * 52px leading tile, stacked mono meta + title + tag chip, and right-aligned status/artefact.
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
      {leading ? <div className="shrink-0 pt-0.5">{leading}</div> : null}

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <div
            lang={lang}
            className={
              featured
                ? 'pi-serif min-w-0 flex-1 text-[20px] leading-snug text-[var(--ink)] break-words'
                : 'pi-row-title min-w-0 flex-1 break-words'
            }
          >
            {title}
          </div>

          {trailing ? (
            <div className="shrink-0 pt-0.5 text-right">{trailing}</div>
          ) : null}
        </div>

        {meta ? (
          <div className="pi-row-meta pi-en-upper break-words" lang={lang}>
            {meta}
          </div>
        ) : null}

        {tag ? (
          <div className="pt-0.5">
            <span className="pi-tag" lang={lang}>
              {tag}
            </span>
          </div>
        ) : null}
      </div>
    </>
  );

  const classes = `pi-list-row ${featured ? 'pi-list-row--featured' : ''} ${className}`;

  if (to) {
    return (
      <Link to={to} className={`${classes} hover:bg-black/[0.025] focus-visible:rounded-md`}>
        {content}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${classes} w-full cursor-pointer text-left hover:bg-black/[0.025] focus-visible:rounded-md`}
      >
        {content}
      </button>
    );
  }

  return <div className={classes}>{content}</div>;
}
