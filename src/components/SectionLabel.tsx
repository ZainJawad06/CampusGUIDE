import { Link } from 'react-router-dom';

export interface SectionLabelProps {
  label: string;
  actionLabel?: string;
  actionTo?: string;
  onActionClick?: () => void;
  lang?: string;
  className?: string;
}

/**
 * Mono bold uppercase section label sitting on the taupe gradient with an optional underlined "see all" link.
 */
export function SectionLabel({
  label,
  actionLabel,
  actionTo,
  onActionClick,
  lang,
  className = '',
}: SectionLabelProps) {
  return (
    <div className={`flex flex-wrap items-baseline justify-between gap-2 ${className}`}>
      <h2 lang={lang} className="pi-section-label pi-en-upper-wide">
        {label}
      </h2>

      {actionLabel && actionTo ? (
        <Link
          to={actionTo}
          lang={lang}
          className="pi-section-link inline-flex min-h-[44px] items-center px-1"
        >
          {actionLabel}
        </Link>
      ) : actionLabel && onActionClick ? (
        <button
          type="button"
          onClick={onActionClick}
          lang={lang}
          className="pi-section-link inline-flex min-h-[44px] cursor-pointer items-center border-none bg-transparent px-1"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
