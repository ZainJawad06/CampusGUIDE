import { ArtefactFrame, type ArtefactProps } from './ArtefactDefs';

/** Engraved vintage bird postage stamp on cream paper with serrated edges. */
export function BirdStamp({ size, className, title, src }: ArtefactProps) {
  return (
    <ArtefactFrame
      size={size}
      defaultSize={96}
      viewBox="0 0 88 96"
      aspectRatio={88 / 96}
      className={className}
      title={title}
      src={src}
    >
      <g filter="url(#pi-art-shadow)">
        {/* Serrated cream stamp */}
        <path
          d="M10 8 h5 a3 3 0 0 0 6 0 h5 a3 3 0 0 0 6 0 h5 a3 3 0 0 0 6 0 h5 a3 3 0 0 0 6 0 h5 a3 3 0 0 0 6 0 h5 a3 3 0 0 0 6 0 h4 v6 a3 3 0 0 0 0 6 v6 a3 3 0 0 0 0 6 v6 a3 3 0 0 0 0 6 v6 a3 3 0 0 0 0 6 v6 a3 3 0 0 0 0 6 v6 a3 3 0 0 0 0 6 v6 a3 3 0 0 0 0 6 v6 h-4 a3 3 0 0 0 -6 0 h-5 a3 3 0 0 0 -6 0 h-5 a3 3 0 0 0 -6 0 h-5 a3 3 0 0 0 -6 0 h-5 a3 3 0 0 0 -6 0 h-5 a3 3 0 0 0 -6 0 h-5 v-6 a3 3 0 0 0 0 -6 v-6 a3 3 0 0 0 0 -6 v-6 a3 3 0 0 0 0 -6 v-6 a3 3 0 0 0 0 -6 v-6 a3 3 0 0 0 0 -6 v-6 a3 3 0 0 0 0 -6 v-6 a3 3 0 0 0 0 -6 z"
          fill="url(#pi-grad-paper)"
          stroke="#C2B69E"
          strokeWidth="1"
        />
        {/* Inner engraved border */}
        <rect
          x="16"
          y="15"
          width="56"
          height="66"
          rx="1.5"
          fill="#E8DFCD"
          stroke="#1B2A4A"
          strokeWidth="1.2"
        />
        <rect
          x="19"
          y="18"
          width="50"
          height="60"
          stroke="#1B2A4A"
          strokeWidth="0.5"
          strokeDasharray="1.5 1.5"
        />
        {/* Engraved branch */}
        <path d="M22 62 Q40 54 64 59" stroke="#5B554A" strokeWidth="1.4" strokeLinecap="round" />
        <path
          d="M51 57 C55 52, 60 52, 61 55 C57 57, 54 57, 51 57 Z"
          fill="#6F7F2A"
          opacity="0.85"
        />
        {/* Engraved songbird */}
        <path
          d="M32 52 C33 41, 43 34, 51 36 C54 37, 57 36, 59 37 C57 39, 55 40, 53 41 C54 48, 49 56, 39 58 L26 64 L30 56 Z"
          fill="#1B2A4A"
          opacity="0.88"
        />
        {/* Wing feather highlight */}
        <path d="M36 49 Q43 44 49 46" stroke="#EFE8D9" strokeWidth="1" strokeLinecap="round" />
        <circle cx="52.2" cy="38.2" r="1.1" fill="#EFE8D9" />
        {/* Stamp top caption */}
        <text
          x="44"
          y="27"
          textAnchor="middle"
          fontSize="6.5"
          fontFamily="'Courier Prime', monospace"
          fill="#1B2A4A"
          letterSpacing="1.2"
        >
          POSTAGE
        </text>
        <text
          x="44"
          y="74"
          textAnchor="middle"
          fontSize="6"
          fontFamily="Georgia, serif"
          fill="#A63D26"
          letterSpacing="0.8"
        >
          CAMPUS
        </text>
      </g>
    </ArtefactFrame>
  );
}
