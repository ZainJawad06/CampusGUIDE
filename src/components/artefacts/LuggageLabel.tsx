import { ArtefactFrame, type ArtefactProps } from './ArtefactDefs';

/** Tied manila luggage paper label with brass eyelet (Role: Visitor). */
export function LuggageLabel({ size, className, title, src }: ArtefactProps) {
  return (
    <ArtefactFrame
      size={size}
      defaultSize={100}
      viewBox="0 0 108 68"
      aspectRatio={108 / 68}
      className={className}
      title={title}
      src={src}
    >
      <g filter="url(#pi-art-shadow)">
        {/* Twine loop on left */}
        <path
          d="M22 34 C10 32, 4 22, 10 15 C16 9, 25 18, 22 34"
          stroke="#9B876A"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Chamfered manila tag */}
        <path
          d="M28 12 H98 A4 4 0 0 1 102 16 V52 A4 4 0 0 1 98 56 H28 L16 39 V29 Z"
          fill="url(#pi-grad-paper)"
          stroke="#C2B69E"
          strokeWidth="1"
        />
        {/* Reinforced brass eyelet */}
        <circle
          cx="25"
          cy="34"
          r="5.5"
          fill="url(#pi-grad-brass)"
          stroke="#7A5B1F"
          strokeWidth="0.8"
        />
        <circle cx="25" cy="34" r="2.4" fill="#13273D" />
        {/* Ruled label lines */}
        <rect x="37" y="18" width="58" height="32" rx="1.5" stroke="#D1C6B0" strokeWidth="0.9" />
        <text
          x="66"
          y="29"
          textAnchor="middle"
          fontSize="7"
          fontFamily="'Courier Prime', monospace"
          fontWeight="700"
          fill="#1B2A4A"
          letterSpacing="1.5"
        >
          VISITOR
        </text>
        <line x1="43" y1="36" x2="89" y2="36" stroke="#8C8375" strokeWidth="0.9" />
        <line x1="43" y1="43" x2="79" y2="43" stroke="#8C8375" strokeWidth="0.9" opacity="0.7" />
      </g>
    </ArtefactFrame>
  );
}
