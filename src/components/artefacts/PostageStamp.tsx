import { ArtefactFrame, type ArtefactProps } from './ArtefactDefs';

/** Cream postage stamp with serrated perforated edges and tiny engraved landscape (Nav: Search/Explore). */
export function PostageStamp({ size, className, title, src }: ArtefactProps) {
  return (
    <ArtefactFrame
      size={size}
      defaultSize={40}
      viewBox="0 0 64 64"
      className={className}
      title={title}
      src={src}
    >
      <g filter="url(#pi-art-shadow)" transform="rotate(3 32 32)">
        {/* Perforated cream paper silhouette */}
        <path
          d="M11 10 h4 a2.5 2.5 0 0 0 5 0 h3 a2.5 2.5 0 0 0 5 0 h3 a2.5 2.5 0 0 0 5 0 h3 a2.5 2.5 0 0 0 5 0 h4 v4 a2.5 2.5 0 0 0 0 5 v3 a2.5 2.5 0 0 0 0 5 v3 a2.5 2.5 0 0 0 0 5 v3 a2.5 2.5 0 0 0 0 5 v4 h-4 a2.5 2.5 0 0 0 -5 0 h-3 a2.5 2.5 0 0 0 -5 0 h-3 a2.5 2.5 0 0 0 -5 0 h-3 a2.5 2.5 0 0 0 -5 0 h-4 v-4 a2.5 2.5 0 0 0 0 -5 v-3 a2.5 2.5 0 0 0 0 -5 v-3 a2.5 2.5 0 0 0 0 -5 v-3 a2.5 2.5 0 0 0 0 -5 z"
          fill="url(#pi-grad-paper)"
          stroke="#C7BCA6"
          strokeWidth="0.9"
        />
        {/* Inner engraved frame */}
        <rect
          x="16"
          y="15"
          width="32"
          height="34"
          rx="1"
          fill="#DCE4E8"
          stroke="#1B2A4A"
          strokeWidth="1"
        />
        {/* Engraved sun & rolling campus hills */}
        <circle cx="40" cy="22" r="3.4" fill="#D96B3C" opacity="0.85" />
        <path d="M16 39 Q25 28 34 36 T48 33 V49 H16 Z" fill="#5D7052" opacity="0.85" />
        <path d="M16 43 Q28 35 48 42 V49 H16 Z" fill="#1B2A4A" opacity="0.72" />
        {/* Tiny campus arch silhouette */}
        <path
          d="M25 38 V32 H33 V38 M27.5 38 V34.5 A1.5 1.5 0 0 1 30.5 34.5 V38"
          stroke="#FAF5E8"
          strokeWidth="1.1"
        />
        {/* Stamp denomination */}
        <text
          x="19"
          y="22"
          fontSize="6"
          fontFamily="Georgia, serif"
          fill="#1B2A4A"
          fontWeight="700"
        >
          25
        </text>
      </g>
    </ArtefactFrame>
  );
}
