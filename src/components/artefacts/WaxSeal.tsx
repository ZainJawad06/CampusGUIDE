import { ArtefactFrame, type ArtefactProps } from './ArtefactDefs';

/** Sculpted terracotta wax seal with brass rim and cream SOS cross (Emergency floating button). */
export function WaxSeal({ size, className, title, src }: ArtefactProps) {
  return (
    <ArtefactFrame
      size={size}
      defaultSize={56}
      viewBox="0 0 64 64"
      className={className}
      title={title}
      src={src}
    >
      <g>
        {/* Outer brass bezel ring */}
        <circle
          cx="32"
          cy="32"
          r="30"
          fill="url(#pi-grad-brass)"
          stroke="#6C4E19"
          strokeWidth="1"
        />
        {/* Sculpted irregular wax puddle */}
        <path
          d="M32 5 C41 4.5, 49 8, 54 15 C59 22, 60 32, 57 41 C54 50, 45 58, 35 59 C24 60, 14 55, 9 46 C4 37, 5 24, 11 16 C16 9, 24 5.5, 32 5 Z"
          fill="url(#pi-grad-terracotta)"
          stroke="#7E2B19"
          strokeWidth="0.9"
        />
        {/* Recessed stamp ring */}
        <circle
          cx="32"
          cy="32"
          r="21.5"
          fill="none"
          stroke="#F3EBDD"
          strokeWidth="1.2"
          opacity="0.6"
        />
        <circle cx="32" cy="32" r="18.5" fill="#A63D26" stroke="#7A2816" strokeWidth="0.8" />
        {/* Crisp cream emergency cross + SOS */}
        <path d="M29 19 H35 V26 H42 V32 H35 V39 H29 V32 H22 V26 H29 Z" fill="#F3EBDD" />
        <text
          x="32"
          y="48"
          textAnchor="middle"
          fontSize="7.5"
          fontFamily="'Courier Prime', monospace"
          fontWeight="700"
          fill="#F3EBDD"
          letterSpacing="1.4"
        >
          SOS
        </text>
      </g>
    </ArtefactFrame>
  );
}
