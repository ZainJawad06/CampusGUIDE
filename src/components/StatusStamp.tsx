import type { OpenStatusState } from '../lib/hours';

export interface StatusStampProps {
  state: OpenStatusState;
  /** Localized text built from the hours library result. Never color-only. */
  label: string;
  className?: string;
  lang?: string;
}

/**
 * Rotated (-2deg) rubber-stamp status pill with double border and explicit translated text.
 */
export function StatusStamp({ state, label, className = '', lang }: StatusStampProps) {
  return (
    <span
      lang={lang}
      className={`pi-stamp pi-stamp--${state} pi-en-upper ${className}`}
    >
      {label}
    </span>
  );
}
