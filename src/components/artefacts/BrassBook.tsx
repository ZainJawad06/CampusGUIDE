import { ArtefactFrame, type ArtefactProps } from './ArtefactDefs';

/** Olive-green cloth notebook with brass corner protectors and spine (Nav: Checklist). */
export function BrassBook({ size, className, title, src }: ArtefactProps) {
  return (
    <ArtefactFrame
      size={size}
      defaultSize={40}
      viewBox="0 0 64 64"
      className={className}
      title={title}
      src={src}
    >
      <g filter="url(#pi-art-shadow)" transform="rotate(-4 32 32)">
        {/* Cream page block peeking right */}
        <rect
          x="16"
          y="10"
          width="36"
          height="44"
          rx="3"
          fill="url(#pi-grad-paper)"
          stroke="#C2B69F"
          strokeWidth="0.8"
        />
        <line x1="49" y1="12" x2="49" y2="52" stroke="#D5CBB5" strokeWidth="0.8" />
        {/* Olive cloth cover */}
        <rect
          x="12"
          y="8"
          width="36"
          height="46"
          rx="3"
          fill="url(#pi-grad-olive)"
          stroke="#3E4916"
          strokeWidth="1"
        />
        {/* Stitched dark spine */}
        <rect x="12" y="8" width="7" height="46" rx="2" fill="#465219" />
        <line x1="19" y1="9" x2="19" y2="53" stroke="#9CAF4B" strokeWidth="0.7" opacity="0.6" />
        {/* Brass corners */}
        <path
          d="M40 8 H46 A2 2 0 0 1 48 10 V16 Z"
          fill="url(#pi-grad-brass)"
          stroke="#7A5B1F"
          strokeWidth="0.6"
        />
        <path
          d="M40 54 H46 A2 2 0 0 0 48 52 V46 Z"
          fill="url(#pi-grad-brass)"
          stroke="#7A5B1F"
          strokeWidth="0.6"
        />
        {/* Cream pasted title plate */}
        <rect
          x="24"
          y="18"
          width="18"
          height="11"
          rx="1.5"
          fill="url(#pi-grad-paper)"
          stroke="#B08A3E"
          strokeWidth="0.7"
        />
        <line
          x1="27"
          y1="22"
          x2="39"
          y2="22"
          stroke="#5B554A"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <line
          x1="29"
          y1="25.5"
          x2="37"
          y2="25.5"
          stroke="#5B554A"
          strokeWidth="0.9"
          strokeLinecap="round"
          opacity="0.75"
        />
        {/* Ribbon bookmark */}
        <path d="M31 54 V60 L33.5 58 L36 60 V54 Z" fill="url(#pi-grad-terracotta)" />
      </g>
    </ArtefactFrame>
  );
}
