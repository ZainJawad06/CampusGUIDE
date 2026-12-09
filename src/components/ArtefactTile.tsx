import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

const TILT_DEGREES = [-3, 2, -1] as const;

export interface ArtefactTileProps {
  /** Illustrated artefact artwork (96-110px wide). */
  artefact: ReactNode;
  /** Mono caption line (e.g. "OPEN · UNTIL 5 PM" or role subtitle). */
  caption: string;
  /** Serif title (e.g. location name or role name). */
  title: string;
  /** Index used to alternate subtle physical tilts (-3deg, +2deg, -1deg). */
  tiltIndex?: number;
  to?: string;
  onClick?: () => void;
  className?: string;
  lang?: string;
}

/**
 * Physical artefact object sitting directly on the taupe gradient with zero card chrome,
 * subtle alternating tilt, mono caption, and Newsreader serif title.
 */
export function ArtefactTile({
  artefact,
  caption,
  title,
  tiltIndex = 0,
  to,
  onClick,
  className = '',
  lang,
}: ArtefactTileProps) {
  const angle = TILT_DEGREES[Math.abs(tiltIndex) % TILT_DEGREES.length] ?? 0;

  const inner = (
    <>
      <div
        className="pi-artefact-tile__visual flex h-[86px] w-[108px] items-center justify-center"
        style={{ transform: `rotate(${angle}deg)` }}
        aria-hidden="true"
      >
        {artefact}
      </div>
      <div className="min-w-0 max-w-[132px] space-y-0.5 pt-1">
        <p
          lang={lang}
          className="pi-mono pi-en-upper text-[11px] leading-snug text-[var(--ink-on-taupe)] break-words"
        >
          {caption}
        </p>
        <p
          lang={lang}
          className="pi-serif text-[19px] leading-tight text-[var(--ink)] break-words"
        >
          {title}
        </p>
      </div>
    </>
  );

  if (to) {
    return (
      <Link to={to} className={`pi-artefact-tile min-h-[44px] shrink-0 ${className}`}>
        {inner}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={`pi-artefact-tile min-h-[44px] shrink-0 ${className}`}
    >
      {inner}
    </button>
  );
}
