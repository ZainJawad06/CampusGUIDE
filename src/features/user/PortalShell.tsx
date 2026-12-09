import type { ReactNode } from 'react';
import {
  ArtefactDefs,
  BirdStamp,
  BrassBook,
  BrassTag,
  Envelope,
  GinkgoLeaf,
  IdCardPrint,
  LuggageLabel,
  PostageStamp,
  PressedFlower,
  TramTicket,
  type ArtefactKind,
} from '../../components/artefacts';
import { BottomNav, type BottomNavItem } from '../../components/BottomNav';
import { EmergencySeal } from '../../components/EmergencySeal';
import { useUserT } from './hooks/useUserT';

export type ActiveNavTab = 'home' | 'checklist' | 'search' | 'more' | 'none';

export interface PortalShellProps {
  datasetId: string;
  activeTab: ActiveNavTab;
  /** 'gradient' = navy linen to warm taupe gradient (Home, Checklist, Location); 'solid' = full navy linen (Chooser, Emergency). */
  backdrop?: 'gradient' | 'solid';
  showBottomNav?: boolean;
  showEmergencySeal?: boolean;
  children: ReactNode;
}

/**
 * Shared mobile-first 360px–430px centered Paper & Ink shell.
 * Mounts shared SVG <ArtefactDefs/>, torn-paper BottomNav, and floating EmergencySeal.
 */
export function PortalShell({
  datasetId,
  activeTab,
  backdrop = 'gradient',
  showBottomNav = true,
  showEmergencySeal = true,
  children,
}: PortalShellProps) {
  const { ut, language } = useUserT();
  const basePath = `/c/${datasetId}`;

  const navItems: BottomNavItem[] = [
    {
      id: 'home',
      label: ut('portal.nav.home'),
      to: basePath,
      icon: <PressedFlower size={38} />,
      active: activeTab === 'home',
    },
    {
      id: 'checklist',
      label: ut('portal.nav.checklist'),
      to: `${basePath}/checklist`,
      icon: <BrassBook size={38} />,
      active: activeTab === 'checklist',
    },
    {
      id: 'search',
      label: ut('portal.nav.search'),
      to: `${basePath}/search`,
      icon: <PostageStamp size={38} />,
      active: activeTab === 'search',
    },
    {
      id: 'more',
      label: ut('portal.nav.more'),
      // Uses existing /privacy route until Prompt 5 registers /more alias (both render More screen)
      to: `${basePath}/privacy`,
      icon: <BrassTag size={38} />,
      active: activeTab === 'more',
    },
  ];

  return (
    <div className="pi-portal-root" lang={language}>
      <ArtefactDefs />
      <div
        className={`pi-column ${
          backdrop === 'gradient' ? 'pi-navy-canvas' : 'pi-navy-solid'
        }`}
      >
        <div
          className={`pi-column-inner ${
            showBottomNav ? '' : 'pi-column-inner--no-nav'
          }`}
        >
          {children}
        </div>

        {showEmergencySeal ? (
          <EmergencySeal
            to={`${basePath}/emergency`}
            ariaLabel={ut('emergency.buttonLabel')}
          />
        ) : null}

        {showBottomNav ? (
          <BottomNav
            items={navItems}
            ariaLabel={ut('portal.nav.aria')}
            lang={language}
          />
        ) : null}
      </div>
    </div>
  );
}

/** Helper to render an illustrated artefact component from an ArtefactKind key. */
export function renderArtefact(kind: ArtefactKind, size = 96): ReactNode {
  switch (kind) {
    case 'tram_ticket':
      return <TramTicket size={size} />;
    case 'bird_stamp':
      return <BirdStamp size={Math.round(size * 0.86)} />;
    case 'ginkgo_leaf':
      return <GinkgoLeaf size={Math.round(size * 0.86)} />;
    case 'envelope':
      return <Envelope size={size} />;
    case 'luggage_label':
      return <LuggageLabel size={size} />;
    case 'id_card':
      return <IdCardPrint size={size} />;
    case 'brass_book':
      return <BrassBook size={Math.round(size * 0.84)} />;
    case 'postage_stamp':
      return <PostageStamp size={Math.round(size * 0.84)} />;
  }
}
