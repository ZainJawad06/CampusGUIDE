import { ArtefactFrame, type ArtefactProps } from './ArtefactDefs';

export interface TearCalendarProps extends ArtefactProps {
  /** Day number (1–31) to print on the tear-off page. */
  day?: number;
  /** Short month label (e.g. DEC) to print in terracotta mono. */
  month?: string;
}

/** White tear-off desk calendar with spiral rings, terracotta month strip, and serif date number. */
export function TearCalendar({
  size,
  className,
  title,
  src,
  day = 9,
  month = 'DEC',
}: TearCalendarProps) {
  return (
    <ArtefactFrame
      size={size}
      defaultSize={36}
      viewBox="0 0 64 64"
      className={className}
      title={title}
      src={src}
    >
      <g filter="url(#pi-art-shadow)" transform="rotate(2 32 32)">
        {/* Back shadow page */}
        <rect x="12" y="13" width="42" height="44" rx="4" fill="#D5CCB8" />
        {/* Main crisp cream page */}
        <rect
          x="10"
          y="11"
          width="42"
          height="44"
          rx="4"
          fill="#FAF6EC"
          stroke="#C7BCA6"
          strokeWidth="0.9"
        />
        {/* Top terracotta header strip */}
        <path
          d="M10 15 A4 4 0 0 1 14 11 H48 A4 4 0 0 1 52 15 V25 H10 Z"
          fill="url(#pi-grad-terracotta)"
        />
        {/* Spiral binding rings */}
        {[18, 26, 34, 42].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="15" r="2.2" fill="#5A2215" />
            <path
              d={`M${cx - 1.5} 14 C${cx - 1.5} 6, ${cx + 1.5} 6, ${cx + 1.5} 14`}
              stroke="url(#pi-grad-brass)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </g>
        ))}
        {/* Month label */}
        <text
          x="31"
          y="23"
          textAnchor="middle"
          fontSize="7.5"
          fontFamily="'Courier Prime', monospace"
          fontWeight="700"
          fill="#FAF6EC"
          letterSpacing="1.2"
        >
          {month.slice(0, 4)}
        </text>
        {/* Big serif date numeral */}
        <text
          x="31"
          y="46.5"
          textAnchor="middle"
          fontSize="23"
          fontFamily="Georgia, serif"
          fontWeight="500"
          fill="#1C2233"
        >
          {day}
        </text>
        {/* Curled page corner hint */}
        <path d="M44 55 L52 47 V51 A4 4 0 0 1 48 55 Z" fill="#E3DAC6" />
      </g>
    </ArtefactFrame>
  );
}
