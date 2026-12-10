import type { LocationCategory } from '../../data/types';
import { ArtefactFrame } from './ArtefactDefs';
import { resolveCategoryThumbKind } from './artefactKinds';

export interface CategoryThumbProps {
  category: LocationCategory;
  locationId?: string;
  tags?: readonly string[];
  size?: number;
  className?: string;
}

/**
 * 52px warm illustrated physical-object thumbnail per campus category.
 * Replaces photographic thumbnails on list rows with matching Paper & Ink objects.
 */
export function CategoryThumb({
  category,
  locationId,
  tags,
  size = 38,
  className,
}: CategoryThumbProps) {
  const kind = resolveCategoryThumbKind(category, locationId, tags);

  return (
    <div className={`pi-thumb ${className ?? ''}`} aria-hidden="true">
      <ArtefactFrame size={size} defaultSize={38} viewBox="0 0 48 48">
        {kind === 'library' && (
          <g>
            {/* Open cream book on warm desk */}
            <path
              d="M6 15 Q15 11 24 15 V37 Q15 33 6 37 Z"
              fill="url(#pi-grad-paper)"
              stroke="#8B7E6A"
              strokeWidth="1"
            />
            <path
              d="M42 15 Q33 11 24 15 V37 Q33 33 42 37 Z"
              fill="#F8F2E4"
              stroke="#8B7E6A"
              strokeWidth="1"
            />
            <line x1="24" y1="15" x2="24" y2="37" stroke="#6E685C" strokeWidth="1.2" />
            <path
              d="M10 21 H20 M10 25 H19 M10 29 H18 M28 21 H38 M28 25 H37 M28 29 H35"
              stroke="#5B554A"
              strokeWidth="1"
              strokeLinecap="round"
              opacity="0.7"
            />
            <path d="M31 14 V24 L33 22 L35 24 V14 Z" fill="url(#pi-grad-terracotta)" />
          </g>
        )}

        {kind === 'canteen' && (
          <g>
            {/* Ceramic cup and saucer with subtle steam */}
            <ellipse
              cx="23"
              cy="36"
              rx="15"
              ry="4"
              fill="#D5CCB8"
              stroke="#8B7E6A"
              strokeWidth="0.9"
            />
            <path
              d="M12 20 H34 V28 C34 33, 29 36, 23 36 C17 36, 12 33, 12 28 Z"
              fill="url(#pi-grad-paper)"
              stroke="#6E685C"
              strokeWidth="1"
            />
            <path
              d="M34 22 C39 22, 39 30, 34 30"
              stroke="#6E685C"
              strokeWidth="2.2"
              fill="none"
              strokeLinecap="round"
            />
            <ellipse cx="23" cy="20" rx="11" ry="2.8" fill="#7A4B2A" />
            <path
              d="M19 15 C18 12, 20 11, 19 8 M26 14 C25 11, 27 10, 26 7"
              stroke="#B08A3E"
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.7"
            />
          </g>
        )}

        {kind === 'medical' && (
          <g>
            {/* Brass & cream first-aid tin */}
            <path
              d="M18 14 V10 H30 V14"
              stroke="url(#pi-grad-brass)"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <rect
              x="8"
              y="14"
              width="32"
              height="24"
              rx="4"
              fill="url(#pi-grad-paper)"
              stroke="#8B6B29"
              strokeWidth="1.2"
            />
            <rect
              x="8"
              y="14"
              width="32"
              height="5"
              rx="2"
              fill="url(#pi-grad-brass)"
              opacity="0.75"
            />
            <path
              d="M22 22 H26 V26 H30 V30 H26 V34 H22 V30 H18 V26 H22 Z"
              fill="url(#pi-grad-terracotta)"
            />
          </g>
        )}

        {kind === 'hostel' && (
          <g>
            {/* Brass room key attached to paper tag */}
            <rect
              x="19"
              y="22"
              width="21"
              height="14"
              rx="2.5"
              transform="rotate(14 29 29)"
              fill="url(#pi-grad-paper)"
              stroke="#B08A3E"
              strokeWidth="1"
            />
            <circle
              cx="16"
              cy="18"
              r="6.5"
              fill="none"
              stroke="url(#pi-grad-brass)"
              strokeWidth="3.2"
            />
            <path
              d="M21 22 L33 34 M27 28 L31 24 M30 31 L34 27"
              stroke="url(#pi-grad-brass)"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </g>
        )}

        {kind === 'admin' && (
          <g>
            {/* Wooden & brass office rubber stamp */}
            <path
              d="M20 22 C18 15, 20 9, 24 9 C28 9, 30 15, 28 22 Z"
              fill="#7D4F2D"
              stroke="#533219"
              strokeWidth="0.9"
            />
            <rect
              x="11"
              y="22"
              width="26"
              height="8"
              rx="2"
              fill="url(#pi-grad-brass)"
              stroke="#7A5B1F"
              strokeWidth="0.9"
            />
            <rect x="13" y="30" width="22" height="4" rx="1" fill="#A63D26" />
            <line
              x1="9"
              y1="37"
              x2="39"
              y2="37"
              stroke="#5B554A"
              strokeWidth="1.2"
              strokeDasharray="3 2"
            />
          </g>
        )}

        {kind === 'lab' && (
          <g>
            {/* Erlenmeyer glass flask with olive elixir */}
            <path
              d="M20 9 H28 M21 9 V19 L11 36 A3 3 0 0 0 13.6 40 H34.4 A3 3 0 0 0 37 36 L27 19 V9"
              fill="url(#pi-grad-glass)"
              stroke="#1B2A4A"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <path
              d="M14.5 31 H33.5 L36.5 36.5 A2.5 2.5 0 0 1 34.4 39.5 H13.6 A2.5 2.5 0 0 1 11.5 36.5 Z"
              fill="url(#pi-grad-olive)"
              opacity="0.82"
            />
            <circle cx="22" cy="34" r="1.4" fill="#FAF5E8" opacity="0.7" />
            <circle cx="27" cy="36" r="1.1" fill="#FAF5E8" opacity="0.7" />
          </g>
        )}

        {kind === 'gate' && (
          <g>
            {/* Vintage iron gate key */}
            <circle cx="15" cy="24" r="7" fill="none" stroke="#1B2A4A" strokeWidth="3.2" />
            <circle cx="15" cy="24" r="2.2" fill="url(#pi-grad-brass)" />
            <line
              x1="22"
              y1="24"
              x2="41"
              y2="24"
              stroke="#1B2A4A"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M33 24 V32 M38 24 V30"
              stroke="#1B2A4A"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </g>
        )}

        {kind === 'transport' && (
          <g>
            {/* Vintage bus ticket stub */}
            <path
              d="M7 15 H41 V21 A3 3 0 0 0 41 27 V33 H7 V27 A3 3 0 0 0 7 21 Z"
              fill="url(#pi-grad-ticket)"
              stroke="#8F3420"
              strokeWidth="0.9"
            />
            <line
              x1="17"
              y1="16"
              x2="17"
              y2="32"
              stroke="#FAF2E4"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
            <line
              x1="22"
              y1="22"
              x2="36"
              y2="22"
              stroke="#FAF2E4"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <line
              x1="22"
              y1="26.5"
              x2="32"
              y2="26.5"
              stroke="#FAF2E4"
              strokeWidth="1.1"
              strokeLinecap="round"
              opacity="0.8"
            />
          </g>
        )}

        {kind === 'sports' && (
          <g>
            {/* Vintage pennant flag */}
            <line
              x1="12"
              y1="10"
              x2="12"
              y2="40"
              stroke="#7A5B1F"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M13 12 L39 20 L13 29 Z"
              fill="url(#pi-grad-olive)"
              stroke="#48541A"
              strokeWidth="0.9"
            />
            <path d="M13 18 L24 20.5 L13 23 Z" fill="url(#pi-grad-brass)" />
          </g>
        )}

        {kind === 'default' && (
          <g>
            {/* Folded campus paper map */}
            <path
              d="M8 14 L18 11 L30 15 L40 12 V35 L30 38 L18 34 L8 37 Z"
              fill="url(#pi-grad-paper)"
              stroke="#8B7E6A"
              strokeWidth="1"
              strokeLinejoin="round"
            />
            <line x1="18" y1="11" x2="18" y2="34" stroke="#C7BCA6" strokeWidth="1" />
            <line x1="30" y1="15" x2="30" y2="38" stroke="#C7BCA6" strokeWidth="1" />
            <path
              d="M12 29 Q21 20 27 25 T36 19"
              stroke="#C4543A"
              strokeWidth="1.5"
              strokeDasharray="2 2"
              fill="none"
            />
            <circle cx="35" cy="19" r="2.2" fill="#C4543A" />
          </g>
        )}
      </ArtefactFrame>
    </div>
  );
}
