import { ArtefactFrame, type ArtefactProps } from './ArtefactDefs';

/** Round aged brass luggage tag with punched hole and stamped border (Nav: More). */
export function BrassTag({ size, className, title, src }: ArtefactProps) {
  return (
    <ArtefactFrame
      size={size}
      defaultSize={40}
      viewBox="0 0 64 64"
      className={className}
      title={title}
      src={src}
    >
      <g filter="url(#pi-art-shadow)">
        {/* Fine twine loop */}
        <path
          d="M32 14 C32 6, 39 5, 39 11 C39 14, 35 16, 32 16"
          stroke="#8D7B60"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Brass disc */}
        <circle
          cx="32"
          cy="35"
          r="21"
          fill="url(#pi-grad-brass)"
          stroke="#6D4F19"
          strokeWidth="1.1"
        />
        {/* Specular highlight arc */}
        <path
          d="M17 26 A18 18 0 0 1 43 20"
          stroke="#FFF5D6"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.55"
        />
        {/* Inner engraved ring */}
        <circle cx="32" cy="35" r="16.5" stroke="#6B4D18" strokeWidth="0.9" strokeDasharray="2 2" />
        {/* Punched eyelet hole */}
        <circle cx="32" cy="20" r="3" fill="#0E1F33" stroke="#6D4F19" strokeWidth="1" />
        {/* Stamped emblem lines */}
        <line
          x1="23"
          y1="34"
          x2="41"
          y2="34"
          stroke="#533B10"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <line
          x1="26"
          y1="39.5"
          x2="38"
          y2="39.5"
          stroke="#533B10"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <circle cx="32" cy="45" r="1.4" fill="#533B10" />
      </g>
    </ArtefactFrame>
  );
}
