import { useState, type ReactNode } from 'react';

export interface ArtefactProps {
  /** Pixel width/height (default varies per artefact). */
  size?: number;
  className?: string;
  /** Accessible title. When omitted, icon is marked aria-hidden="true". */
  title?: string;
  /** Optional cut-out PNG override path (e.g. /artefacts/pressed-flower.png). */
  src?: string;
}

/**
 * Shared SVG gradient and paper-grain filter definitions.
 * Mount once at the root of a view or portal so inline artefacts stay lightweight (<6 KB each).
 */
export function ArtefactDefs() {
  return (
    <svg
      width="0"
      height="0"
      aria-hidden="true"
      focusable="false"
      style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}
    >
      <defs>
        <linearGradient id="pi-grad-brass" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E6C97A" />
          <stop offset="48%" stopColor="#B08A3E" />
          <stop offset="100%" stopColor="#7A5B1F" />
        </linearGradient>

        <linearGradient id="pi-grad-paper" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FAF5E8" />
          <stop offset="60%" stopColor="#EFE8D9" />
          <stop offset="100%" stopColor="#D9CEB8" />
        </linearGradient>

        <linearGradient id="pi-grad-terracotta" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#DA6A4F" />
          <stop offset="55%" stopColor="#C4543A" />
          <stop offset="100%" stopColor="#8F3420" />
        </linearGradient>

        <linearGradient id="pi-grad-ticket" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E88452" />
          <stop offset="55%" stopColor="#D96B3C" />
          <stop offset="100%" stopColor="#B54B22" />
        </linearGradient>

        <linearGradient id="pi-grad-olive" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#8B9D3B" />
          <stop offset="55%" stopColor="#6F7F2A" />
          <stop offset="100%" stopColor="#48541A" />
        </linearGradient>

        <linearGradient id="pi-grad-blossom" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F0B5B5" />
          <stop offset="55%" stopColor="#D98C8C" />
          <stop offset="100%" stopColor="#B36166" />
        </linearGradient>

        <linearGradient id="pi-grad-glass" x1="15%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.82" />
          <stop offset="45%" stopColor="#DCE8F2" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#8CA7BE" stopOpacity="0.35" />
        </linearGradient>

        <linearGradient id="pi-grad-navy" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#263B63" />
          <stop offset="100%" stopColor="#12213A" />
        </linearGradient>

        <filter id="pi-art-shadow" x="-15%" y="-15%" width="130%" height="135%">
          <feDropShadow dx="0" dy="2" stdDeviation="1.8" floodColor="#08101C" floodOpacity="0.32" />
        </filter>
      </defs>
    </svg>
  );
}

interface ArtefactFrameProps extends ArtefactProps {
  defaultSize: number;
  viewBox: string;
  aspectRatio?: number; // width / height
  children: ReactNode;
}

export function ArtefactFrame({
  size,
  defaultSize,
  viewBox,
  aspectRatio = 1,
  className = '',
  title,
  src,
  children,
}: ArtefactFrameProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const width = size ?? defaultSize;
  const height = Math.round(width / aspectRatio);

  if (src && !imgFailed) {
    return (
      <img
        src={src}
        width={width}
        height={height}
        alt={title ?? ''}
        aria-hidden={title ? undefined : true}
        className={className}
        style={{ objectFit: 'contain' }}
        onError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <svg
      width={width}
      height={height}
      viewBox={viewBox}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}
