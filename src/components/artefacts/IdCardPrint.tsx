import { ArtefactFrame, type ArtefactProps } from './ArtefactDefs';

/** Vintage cream & navy student ID card print with brass clip (Role: Student). */
export function IdCardPrint({ size, className, title, src }: ArtefactProps) {
  return (
    <ArtefactFrame
      size={size}
      defaultSize={100}
      viewBox="0 0 108 72"
      aspectRatio={108 / 72}
      className={className}
      title={title}
      src={src}
    >
      <g filter="url(#pi-art-shadow)">
        {/* Brass clip top centre */}
        <rect
          x="46"
          y="3"
          width="16"
          height="9"
          rx="2.5"
          fill="url(#pi-grad-brass)"
          stroke="#7A5B1F"
          strokeWidth="0.8"
        />
        {/* Cream card */}
        <rect
          x="8"
          y="10"
          width="92"
          height="56"
          rx="4"
          fill="url(#pi-grad-paper)"
          stroke="#C2B69E"
          strokeWidth="1"
        />
        {/* Top navy header band */}
        <path d="M8 14 A4 4 0 0 1 12 10 H96 A4 4 0 0 1 100 14 V22 H8 Z" fill="url(#pi-grad-navy)" />
        <text
          x="54"
          y="18.5"
          textAnchor="middle"
          fontSize="6.5"
          fontFamily="'Courier Prime', monospace"
          fill="#F3EBDD"
          letterSpacing="1.6"
        >
          STUDENT CARD
        </text>
        {/* Vintage portrait frame */}
        <rect
          x="15"
          y="27"
          width="24"
          height="31"
          rx="2"
          fill="#DDD4C1"
          stroke="#B08A3E"
          strokeWidth="0.9"
        />
        <circle cx="27" cy="37" r="5" fill="#5B554A" opacity="0.7" />
        <path d="M18 55 C19 47, 35 47, 36 55" fill="#5B554A" opacity="0.7" />
        {/* Typewriter rule lines */}
        <line
          x1="46"
          y1="33"
          x2="90"
          y2="33"
          stroke="#1C2233"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.8"
        />
        <line
          x1="46"
          y1="41"
          x2="82"
          y2="41"
          stroke="#5B554A"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <line
          x1="46"
          y1="48"
          x2="74"
          y2="48"
          stroke="#5B554A"
          strokeWidth="1.2"
          strokeLinecap="round"
          opacity="0.75"
        />
        {/* Terracotta stamp mark */}
        <circle
          cx="86"
          cy="53"
          r="6"
          stroke="#C4543A"
          strokeWidth="1"
          strokeDasharray="2 1"
          opacity="0.8"
        />
      </g>
    </ArtefactFrame>
  );
}
