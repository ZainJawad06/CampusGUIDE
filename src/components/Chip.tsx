import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  children: ReactNode;
  active?: boolean;
  surface?: 'paper' | 'navy';
  lang?: string;
}

/**
 * Interactive filter pill chip (34px+ height, mono lowercase in English, script-safe in Indic languages).
 */
export function Chip({
  children,
  active = false,
  surface = 'paper',
  className = '',
  lang,
  type = 'button',
  ...rest
}: ChipProps) {
  return (
    <button
      type={type}
      lang={lang}
      aria-pressed={active}
      className={`pi-chip pi-en-lower min-h-[36px] shrink-0 ${
        surface === 'navy' ? 'pi-chip--on-navy' : ''
      } ${active ? 'pi-chip--active' : ''} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
