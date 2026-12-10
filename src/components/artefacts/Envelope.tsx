import { ArtefactFrame, type ArtefactProps } from './ArtefactDefs';

/** Cream paper envelope with folded flap and mini stamp (Role: Applicant, NoResult state). */
export function Envelope({ size, className, title, src }: ArtefactProps) {
  return (
    <ArtefactFrame
      size={size}
      defaultSize={100}
      viewBox="0 0 108 74"
      aspectRatio={108 / 74}
      className={className}
      title={title}
      src={src}
    >
      <g filter="url(#pi-art-shadow)">
        {/* Envelope body */}
        <rect
          x="6"
          y="8"
          width="96"
          height="58"
          rx="3"
          fill="url(#pi-grad-paper)"
          stroke="#C2B69F"
          strokeWidth="1"
        />
        {/* Bottom fold lines */}
        <path d="M7 65 L45 36 M101 65 L63 36" stroke="#D1C6B0" strokeWidth="1" />
        {/* Top triangular flap */}
        <path d="M6 9 L54 41 L102 9" fill="#F5EFE2" stroke="#C7BCA6" strokeWidth="1" />
        {/* Tiny postage stamp */}
        <rect
          x="82"
          y="14"
          width="14"
          height="17"
          rx="1"
          fill="#E3DAC6"
          stroke="#1B2A4A"
          strokeWidth="0.8"
          strokeDasharray="1.5 1"
        />
        <circle cx="89" cy="22" r="3" fill="#C4543A" opacity="0.8" />
        {/* Tiny terracotta wax dot at flap tip */}
        <circle
          cx="54"
          cy="40"
          r="5"
          fill="url(#pi-grad-terracotta)"
          stroke="#7E2B19"
          strokeWidth="0.6"
        />
        {/* Handwritten address hint lines */}
        <line
          x1="16"
          y1="49"
          x2="42"
          y2="49"
          stroke="#6E685C"
          strokeWidth="1.2"
          strokeLinecap="round"
          opacity="0.65"
        />
        <line
          x1="16"
          y1="55"
          x2="36"
          y2="55"
          stroke="#6E685C"
          strokeWidth="1"
          strokeLinecap="round"
          opacity="0.5"
        />
      </g>
    </ArtefactFrame>
  );
}
