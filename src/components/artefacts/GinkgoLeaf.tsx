import { ArtefactFrame, type ArtefactProps } from './ArtefactDefs';

/** Pressed green ginkgo leaf artefact (Role: Parent, garden/ground places). */
export function GinkgoLeaf({ size, className, title, src }: ArtefactProps) {
  return (
    <ArtefactFrame
      size={size}
      defaultSize={96}
      viewBox="0 0 88 92"
      aspectRatio={88 / 92}
      className={className}
      title={title}
      src={src}
    >
      <g filter="url(#pi-art-shadow)">
        {/* Slender petiole stem */}
        <path
          d="M44 57 C44 68, 46 78, 50 86"
          stroke="#5A6922"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        {/* Fan-shaped bilobed ginkgo blade */}
        <path
          d="M44 58 C27 52, 12 37, 14 21 C20 14, 33 14, 41 25 C43 28, 44 29, 44 24 C45 14, 58 10, 70 16 C77 28, 65 50, 44 58 Z"
          fill="url(#pi-grad-olive)"
          stroke="#3E4916"
          strokeWidth="0.9"
        />
        {/* Fine radiating botanical veins */}
        {[
          'M44 56 L22 25',
          'M44 56 L30 20',
          'M44 56 L38 24',
          'M44 56 L50 20',
          'M44 56 L60 19',
          'M44 56 L67 28',
        ].map((d) => (
          <path
            key={d}
            d={d}
            stroke="#DCE5A0"
            strokeWidth="0.7"
            opacity="0.52"
            strokeLinecap="round"
          />
        ))}
      </g>
    </ArtefactFrame>
  );
}
