import { ArtefactFrame, type ArtefactProps } from './ArtefactDefs';

/** Brass-rimmed magnifying glass with glass lens highlight (Header search). */
export function Magnifier({ size, className, title, src }: ArtefactProps) {
  return (
    <ArtefactFrame
      size={size}
      defaultSize={34}
      viewBox="0 0 64 64"
      className={className}
      title={title}
      src={src}
    >
      <g filter="url(#pi-art-shadow)">
        {/* Turned brass & walnut handle */}
        <path d="M39 39 L55 55" stroke="#6A4223" strokeWidth="7.5" strokeLinecap="round" />
        <path
          d="M39 39 L55 55"
          stroke="url(#pi-grad-brass)"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeDasharray="6 18"
        />
        {/* Brass collar */}
        <line
          x1="38.5"
          y1="38.5"
          x2="43"
          y2="43"
          stroke="url(#pi-grad-brass)"
          strokeWidth="6.5"
          strokeLinecap="round"
        />
        {/* Outer brass bezel */}
        <circle
          cx="27"
          cy="27"
          r="17"
          fill="url(#pi-grad-brass)"
          stroke="#6D4F19"
          strokeWidth="1"
        />
        {/* Tinted glass lens */}
        <circle
          cx="27"
          cy="27"
          r="13.2"
          fill="url(#pi-grad-glass)"
          stroke="#8B6B29"
          strokeWidth="0.9"
        />
        {/* Curved specular sheen */}
        <path
          d="M18.5 23 A10 10 0 0 1 28 16.5"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.82"
        />
        <circle cx="33.5" cy="33" r="1.4" fill="#FFFFFF" opacity="0.6" />
      </g>
    </ArtefactFrame>
  );
}
