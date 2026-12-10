import { ArtefactFrame, type ArtefactProps } from './ArtefactDefs';

/** Sculpted brass back chevron artwork (Header back button). */
export function BrassChevron({ size, className, title }: ArtefactProps) {
  return (
    <ArtefactFrame
      size={size}
      defaultSize={24}
      viewBox="0 0 28 28"
      className={className}
      title={title}
    >
      <path
        d="M17.5 6 L9.5 14 L17.5 22"
        stroke="url(#pi-grad-brass)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M17.5 6 L9.5 14 L17.5 22"
        stroke="#FFF4D1"
        strokeWidth="0.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.55"
      />
    </ArtefactFrame>
  );
}

/** Sculpted brass close X artwork (Emergency panel & bottom sheets). */
export function BrassClose({ size, className, title }: ArtefactProps) {
  return (
    <ArtefactFrame
      size={size}
      defaultSize={24}
      viewBox="0 0 28 28"
      className={className}
      title={title}
    >
      <path
        d="M7 7 L21 21 M21 7 L7 21"
        stroke="url(#pi-grad-brass)"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M7 7 L21 21 M21 7 L7 21"
        stroke="#FFF4D1"
        strokeWidth="0.8"
        strokeLinecap="round"
        opacity="0.5"
      />
    </ArtefactFrame>
  );
}

/** Vintage brass microphone artwork (Voice search button). */
export function BrassMic({ size, className, title }: ArtefactProps) {
  return (
    <ArtefactFrame
      size={size}
      defaultSize={22}
      viewBox="0 0 28 28"
      className={className}
      title={title}
    >
      <rect
        x="10"
        y="4"
        width="8"
        height="12"
        rx="4"
        fill="url(#pi-grad-brass)"
        stroke="#6D4F19"
        strokeWidth="0.9"
      />
      <line x1="11.5" y1="8" x2="16.5" y2="8" stroke="#6D4F19" strokeWidth="0.8" />
      <line x1="11.5" y1="11" x2="16.5" y2="11" stroke="#6D4F19" strokeWidth="0.8" />
      <path
        d="M7 12.5 C7 16.8, 10.1 19.5, 14 19.5 C17.9 19.5, 21 16.8, 21 12.5"
        stroke="#8A6924"
        strokeWidth="1.9"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M14 19.5 V23.5 M10 23.5 H18"
        stroke="#8A6924"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </ArtefactFrame>
  );
}

/** Brass ink submit arrow for the paper search strip. */
export function BrassArrow({ size, className, title }: ArtefactProps) {
  return (
    <ArtefactFrame
      size={size}
      defaultSize={20}
      viewBox="0 0 24 24"
      className={className}
      title={title}
    >
      <path
        d="M5 12 H18 M13 6.5 L18.5 12 L13 17.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </ArtefactFrame>
  );
}
