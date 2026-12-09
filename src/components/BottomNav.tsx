import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export interface BottomNavItem {
  id: string;
  label: string;
  to: string;
  icon: ReactNode;
  active: boolean;
}

export interface BottomNavProps {
  items: readonly BottomNavItem[];
  ariaLabel: string;
  lang?: string;
}

/**
 * Cream paper bottom navigation bar with torn-paper top edge, drop shadow,
 * four illustrated artefact icons, and terracotta active label.
 */
export function BottomNav({ items, ariaLabel, lang }: BottomNavProps) {
  return (
    <div className="pi-bottom-nav-wrap">
      <div className="pi-bottom-nav-shadow">
        <nav aria-label={ariaLabel} className="pi-bottom-nav pi-paper-surface">
          {items.map((item) => (
            <Link
              key={item.id}
              to={item.to}
              aria-current={item.active ? 'page' : undefined}
              className={`pi-bottom-nav__item ${
                item.active ? 'pi-bottom-nav__item--active' : ''
              }`}
            >
              <span className="pi-bottom-nav__icon" aria-hidden="true">
                {item.icon}
              </span>
              <span lang={lang} className="pi-bottom-nav__label pi-en-upper">
                {item.label}
              </span>
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
