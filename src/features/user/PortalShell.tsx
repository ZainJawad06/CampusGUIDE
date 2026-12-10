import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { APP_NAME } from '../../app/constants';
import {
  ArtefactDefs,
  BrassBook,
  BrassTag,
  PostageStamp,
  PressedFlower,
} from '../../components/artefacts';
import { BottomNav, type BottomNavItem } from '../../components/BottomNav';
import { EmergencySeal } from '../../components/EmergencySeal';
import { getLanguageMeta } from '../../i18n/languages';
import { useUserT } from './hooks/useUserT';

export type ActiveNavTab = 'home' | 'checklist' | 'search' | 'more' | 'none';

export interface PortalShellProps {
  datasetId: string;
  activeTab: ActiveNavTab;
  /** Retained for compatibility across user views. */
  backdrop?: 'gradient' | 'solid';
  showBottomNav?: boolean;
  showEmergencySeal?: boolean;
  /** Optional campus display name shown in the desktop workspace header. */
  campusName?: string;
  /** Optional callback to open language switcher directly from the top workspace bar. */
  onChangeLanguage?: () => void;
  children: ReactNode;
}

function RailGlyph({ id }: { id: 'home' | 'checklist' | 'search' | 'more' }) {
  switch (id) {
    case 'home':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4 10.5L12 4L20 10.5V19C20 19.8 19.3 20.5 18.5 20.5H5.5C4.7 20.5 4 19.8 4 19V10.5Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path d="M9.5 20.5V14H14.5V20.5" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
        </svg>
      );
    case 'checklist':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="4" stroke="currentColor" strokeWidth="1.9" />
          <path
            d="M8.2 12.2L10.8 14.8L16 9.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'search':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.9" />
          <path d="M16 16L20 20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'more':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
          <circle cx="5.5" cy="12" r="2" fill="currentColor" />
          <circle cx="18.5" cy="12" r="2" fill="currentColor" />
        </svg>
      );
  }
}

/**
 * Responsive Paper & Espresso shell:
 * - Desktop / laptop (>= 768px): Rounded warm oat-cream frame with left Kraft/Taupe sidebar rail
 *   featuring the organic cutout active tab + clean top workspace bar.
 * - Mobile (< 768px): Full-bleed edge-to-edge canvas with thumb-friendly bottom tab bar and Emergency wax seal.
 */
export function PortalShell({
  datasetId,
  activeTab,
  backdrop = 'gradient',
  showBottomNav = true,
  showEmergencySeal = true,
  campusName,
  onChangeLanguage,
  children,
}: PortalShellProps) {
  const { ut, language } = useUserT();
  const basePath = `/c/${datasetId}`;
  const langMeta = getLanguageMeta(language);

  const navItems: (BottomNavItem & { key: 'home' | 'checklist' | 'search' | 'more' })[] = [
    {
      key: 'home',
      id: 'home',
      label: ut('portal.nav.home'),
      to: basePath,
      icon: <PressedFlower size={28} />,
      active: activeTab === 'home',
    },
    {
      key: 'checklist',
      id: 'checklist',
      label: ut('portal.nav.checklist'),
      to: `${basePath}/checklist`,
      icon: <BrassBook size={28} />,
      active: activeTab === 'checklist',
    },
    {
      key: 'search',
      id: 'search',
      label: ut('portal.nav.search'),
      to: `${basePath}/search`,
      icon: <PostageStamp size={28} />,
      active: activeTab === 'search',
    },
    {
      key: 'more',
      id: 'more',
      label: ut('portal.nav.more'),
      to: `${basePath}/more`,
      icon: <BrassTag size={28} />,
      active: activeTab === 'more',
    },
  ];

  return (
    <div className="pi-portal-root" lang={language}>
      <ArtefactDefs />
      <div className={`cg-shell ${backdrop === 'gradient' ? 'pi-navy-canvas' : 'pi-navy-solid'}`}>
        {/* Desktop & Laptop Left Taupe Rail */}
        {showBottomNav ? (
          <aside className="cg-rail" aria-label="Workspace sidebar">
            <div className="space-y-6">
              {/* Brand crest at top of taupe rail */}
              <Link
                to={basePath}
                className="flex flex-col items-center gap-2 px-3 text-center text-[var(--rail-text)] no-underline hover:opacity-95"
              >
                <span
                  aria-hidden="true"
                  className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[var(--rail-text)]/40 bg-[var(--espresso)] font-serif text-[20px] font-medium text-[var(--rail-text)] shadow-xs"
                >
                  C
                </span>
                <span className="text-[12.5px] font-semibold tracking-tight text-[var(--rail-text)]">
                  {APP_NAME}
                </span>
              </Link>

              {/* Vertical Navigation with Signature Cutout Active Tab */}
              <nav aria-label="Sidebar navigation" className="cg-rail__nav">
                {navItems.map((item) => (
                  <Link
                    key={item.id}
                    to={item.to}
                    aria-current={item.active ? 'page' : undefined}
                    className={`cg-rail-item ${item.active ? 'cg-rail-item--active' : ''}`}
                  >
                    <span className="cg-rail-item__icon">
                      <RailGlyph id={item.key} />
                    </span>
                    <span lang={language} className="truncate max-w-full px-1">
                      {item.label}
                    </span>
                  </Link>
                ))}
              </nav>
            </div>

            {/* Bottom Utility Links in Rail */}
            <div className="flex flex-col items-center gap-2.5 px-3 pt-4">
              {showEmergencySeal ? (
                <Link
                  to={`${basePath}/emergency`}
                  className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--terracotta)] px-2.5 py-2 text-[11.5px] font-semibold text-[var(--cream-text)] no-underline shadow-xs transition-colors hover:bg-[var(--terracotta-hover)]"
                >
                  {ut('emergency.buttonLabel')}
                </Link>
              ) : null}
              <Link
                to="/admin"
                className="inline-flex min-h-[34px] items-center justify-center rounded-lg px-2 py-1 text-[11.5px] font-medium text-[var(--rail-muted)] no-underline hover:bg-white/10 hover:text-[var(--rail-text)]"
              >
                {ut('nav.admin')}
              </Link>
            </div>
          </aside>
        ) : null}

        {/* Main Oat-Cream Workspace Canvas */}
        <div className={`cg-main ${showBottomNav ? '' : 'cg-main--no-nav'}`}>
          {showBottomNav ? (
            <div className="hidden md:flex items-center justify-between gap-4 pb-5 mb-5 border-b border-[var(--paper-edge)]">
              <div className="min-w-0 flex items-baseline gap-2.5">
                <span className="text-[17px] font-bold tracking-tight text-[var(--ink)] whitespace-nowrap">
                  {APP_NAME}
                </span>
                {campusName ? (
                  <>
                    <span aria-hidden="true" className="text-[var(--ink-muted)]">
                      ·
                    </span>
                    <span lang={language} className="truncate text-[13.5px] font-medium text-[var(--ink-muted)]">
                      {campusName}
                    </span>
                  </>
                ) : null}
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                {activeTab !== 'home' && activeTab !== 'search' ? (
                  <Link
                    to={`${basePath}/search`}
                    className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[var(--paper-edge)] bg-[var(--paper-card)] px-4 py-1.5 text-[13px] font-medium text-[var(--ink-muted)] no-underline shadow-xs transition-colors hover:border-[var(--espresso)] hover:text-[var(--ink)] whitespace-nowrap shrink-0"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="2" />
                      <path d="M16 16L20 20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                    <span>{ut('nav.search')}</span>
                  </Link>
                ) : null}

                {onChangeLanguage ? (
                  <button
                    type="button"
                    onClick={onChangeLanguage}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--paper-edge)] bg-[var(--paper-card)] px-3.5 py-1.5 text-[12.5px] font-semibold text-[var(--ink)] shadow-xs transition-colors hover:border-[var(--espresso)] whitespace-nowrap shrink-0"
                  >
                    <span>{langMeta.nativeLabel}</span>
                  </button>
                ) : (
                  <Link
                    to={`${basePath}/more`}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--paper-edge)] bg-[var(--paper-card)] px-3.5 py-1.5 text-[12.5px] font-semibold text-[var(--ink)] no-underline shadow-xs transition-colors hover:border-[var(--espresso)] whitespace-nowrap shrink-0"
                  >
                    <span>{langMeta.nativeLabel}</span>
                  </Link>
                )}

                {showEmergencySeal ? (
                  <Link
                    to={`${basePath}/emergency`}
                    className="inline-flex min-h-[38px] items-center justify-center rounded-full bg-[var(--terracotta)] px-4 py-1.5 text-[12.5px] font-semibold text-[var(--cream-text)] no-underline shadow-xs transition-colors hover:bg-[var(--terracotta-hover)] whitespace-nowrap shrink-0"
                  >
                    {ut('emergency.buttonLabel')}
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="flex-1">{children}</div>
        </div>

        {/* Mobile Floating Emergency Wax Seal & Bottom Tab Bar (< 768px) */}
        {showEmergencySeal ? (
          <EmergencySeal to={`${basePath}/emergency`} ariaLabel={ut('emergency.buttonLabel')} />
        ) : null}

        {showBottomNav ? (
          <BottomNav items={navItems} ariaLabel={ut('portal.nav.aria')} lang={language} />
        ) : null}
      </div>
    </div>
  );
}
