import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

export interface PaperCardProps {
  children: ReactNode;
  className?: string;
  /** Enables true transparent radial-gradient side notches aligned to an inner <TicketDivider />. */
  notched?: boolean;
  /** Optional fallback notch Y offset in px before measurement. */
  notchY?: number;
  as?: 'section' | 'div' | 'article';
  ariaLabel?: string;
  ariaLabelledBy?: string;
  id?: string;
}

/**
 * Warm cream paper card with 4% paper grain overlay and optional true semicircular
 * side notches cut out via CSS radial-gradient mask so gradient backgrounds show through.
 */
export function PaperCard({
  children,
  className = '',
  notched = false,
  notchY = 108,
  as: Tag = 'div',
  ariaLabel,
  ariaLabelledBy,
  id,
}: PaperCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [measuredNotchY, setMeasuredNotchY] = useState<number>(notchY);

  useEffect(() => {
    if (!notched || !cardRef.current) return;

    const measure = () => {
      const cardEl = cardRef.current;
      if (!cardEl) return;
      const divider = cardEl.querySelector<HTMLElement>('[data-ticket-divider="true"]');
      if (!divider) return;
      const cardRect = cardEl.getBoundingClientRect();
      const divRect = divider.getBoundingClientRect();
      const centerY = Math.round(divRect.top - cardRect.top + divRect.height / 2);
      if (centerY > 12) {
        setMeasuredNotchY(centerY);
      }
    };

    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(cardRef.current);
      return () => ro.disconnect();
    }
    return undefined;
  }, [notched, children]);

  const style: CSSProperties | undefined = notched
    ? ({ '--notch-y': `${measuredNotchY}px` } as CSSProperties)
    : undefined;

  return (
    <Tag
      ref={cardRef as never}
      id={id}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      style={style}
      className={`pi-card pi-paper-grain pi-paper-surface ${notched ? 'pi-card--notched' : ''} ${className}`}
    >
      <div className="relative z-[2]">{children}</div>
    </Tag>
  );
}
