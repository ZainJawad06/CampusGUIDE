import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export interface ArtefactTileProps {
  /** Illustrated artefact artwork. */
  artefact: ReactNode;
  /** Subtitle / live status caption. */
  caption: string;
  /** Primary title (e.g. location name or role name). */
  title: string;
  /** Retained for compatibility with existing callers. */
  tiltIndex?: number;
  to?: string;
  onClick?: () => void;
  className?: string;
  lang?: string;
}

/**
 * Clean square editorial card inspired by the schedule cards in the reference design:
 * crisp top status tag, centered illustration, bold title, and muted subtitle.
 */
export function ArtefactTile({
  artefact,
  caption,
  title,
  to,
  onClick,
  className = '',
  lang,
}: ArtefactTileProps) {
  const inner = (
    <>
      <span
        lang={lang}
        className="inline-block max-w-full truncate rounded-md bg-[var(--espresso)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--espresso-text)]"
      >
        {caption}
      </span>
      <div
        className="pi-artefact-tile__visual flex h-[74px] w-[90px] items-center justify-center"
        aria-hidden="true"
      >
        {artefact}
      </div>
      <div className="w-full min-w-0 space-y-0.5">
        <p lang={lang} className="pi-row-title text-[14.5px] leading-snug text-[var(--ink)] break-words">
          {title}
        </p>
      </div>
    </>
  );

  if (to) {
    return (
      <Link to={to} className={`pi-artefact-tile min-h-[44px] ${className}`}>
        {inner}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={`pi-artefact-tile min-h-[44px] ${className}`}
    >
      {inner}
    </button>
  );
}
