import { ArtefactFrame, type ArtefactProps } from './ArtefactDefs';

/** Pink five-petal pressed botanical flower with faint stem (Nav: Home). */
export function PressedFlower({ size, className, title, src }: ArtefactProps) {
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
        {/* Faint pressed stem */}
        <path
          d="M32 36 C31 44, 34 52, 37 60"
          stroke="#6F7F2A"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.78"
        />
        <path
          d="M33 48 C27 46, 24 48, 22 52 C26 52, 30 51, 33 48 Z"
          fill="url(#pi-grad-olive)"
          opacity="0.75"
        />
        {/* Five pressed petals */}
        {[0, 72, 144, 216, 288].map((angle) => (
          <g key={angle} transform={`rotate(${angle} 32 28)`}>
            <path
              d="M32 28 C25 22, 23 11, 32 8 C41 11, 39 22, 32 28 Z"
              fill="url(#pi-grad-blossom)"
              stroke="#A9585E"
              strokeWidth="0.7"
            />
            <path
              d="M32 26 L32 13 M32 22 L28.5 16 M32 22 L35.5 16"
              stroke="#FAF0EB"
              strokeWidth="0.65"
              strokeLinecap="round"
              opacity="0.6"
            />
          </g>
        ))}
        {/* Golden stamen centre */}
        <circle
          cx="32"
          cy="28"
          r="5.2"
          fill="url(#pi-grad-brass)"
          stroke="#7A5B1F"
          strokeWidth="0.7"
        />
        <circle cx="30.5" cy="26.8" r="1" fill="#FFF7DF" opacity="0.85" />
        <circle cx="33.8" cy="27.5" r="0.9" fill="#FFF7DF" opacity="0.75" />
        <circle cx="32" cy="29.8" r="0.9" fill="#FFF7DF" opacity="0.75" />
      </g>
    </ArtefactFrame>
  );
}
