import { ArtefactFrame, type ArtefactProps } from './ArtefactDefs';

/** Orange tram-ticket artefact with perforated side notches and printed serif/mono typography. */
export function TramTicket({ size, className, title, src }: ArtefactProps) {
  return (
    <ArtefactFrame
      size={size}
      defaultSize={100}
      viewBox="0 0 110 72"
      aspectRatio={110 / 72}
      className={className}
      title={title}
      src={src}
    >
      <g filter="url(#pi-art-shadow)">
        {/* Ticket body with semicircular side notches */}
        <path
          d="M8 6 H102 A4 4 0 0 1 106 10 V28 A7 7 0 0 0 106 42 V60 A4 4 0 0 1 102 64 H8 A4 4 0 0 1 4 60 V42 A7 7 0 0 0 4 28 V10 A4 4 0 0 1 8 6 Z"
          fill="url(#pi-grad-ticket)"
          stroke="#9A3E1B"
          strokeWidth="1"
        />
        {/* Inner cream framing rule */}
        <rect
          x="10"
          y="11"
          width="90"
          height="48"
          rx="2"
          stroke="#F7EBD9"
          strokeWidth="0.9"
          opacity="0.7"
        />
        {/* Perforation dots across middle */}
        <line
          x1="12"
          y1="35"
          x2="98"
          y2="35"
          stroke="#F7EBD9"
          strokeWidth="1.2"
          strokeDasharray="2 4"
          opacity="0.8"
        />
        {/* Printed serif & mono markings */}
        <text
          x="55"
          y="25"
          textAnchor="middle"
          fontSize="11"
          fontFamily="Georgia, serif"
          fill="#FAF2E4"
          letterSpacing="1.6"
        >
          PASS
        </text>
        <text
          x="55"
          y="48"
          textAnchor="middle"
          fontSize="7.5"
          fontFamily="'Courier Prime', monospace"
          fill="#FAF2E4"
          letterSpacing="1.4"
        >
          NO. 042 · ADMIT
        </text>
        <line x1="20" y1="53" x2="90" y2="53" stroke="#FAF2E4" strokeWidth="0.6" opacity="0.55" />
      </g>
    </ArtefactFrame>
  );
}
