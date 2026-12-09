import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost-navy';

interface BaseButtonProps {
  variant?: ButtonVariant;
  fullWidth?: boolean;
  children: ReactNode;
  className?: string;
}

export type ButtonProps = BaseButtonProps &
  (
    | ({ to: string; href?: never } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'>)
    | ({ href: string; to?: never } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'children'>)
    | ({ to?: never; href?: never } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'>)
  );

/**
 * Shared Paper & Ink button (min height 48px, radius 12px, press scale .97).
 * Supports native `<button>`, React Router `<Link>`, or `<a href="tel:...">`.
 */
export function Button({
  variant = 'primary',
  fullWidth = false,
  children,
  className = '',
  ...rest
}: ButtonProps) {
  const classes = `pi-btn pi-btn--${variant} ${fullWidth ? 'w-full' : ''} ${className}`;

  if ('to' in rest && typeof rest.to === 'string') {
    const { to, ..._unused } = rest;
    void _unused;
    return (
      <Link to={to} className={classes}>
        {children}
      </Link>
    );
  }

  if ('href' in rest && typeof rest.href === 'string') {
    const { href, ...anchorRest } = rest;
    return (
      <a href={href} className={classes} {...anchorRest}>
        {children}
      </a>
    );
  }

  const { type = 'button', ...btnRest } = rest as ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button type={type} className={classes} {...btnRest}>
      {children}
    </button>
  );
}
