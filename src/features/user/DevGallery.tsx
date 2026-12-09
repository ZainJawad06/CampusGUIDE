import { useState } from 'react';
import {
  ArtefactDefs,
  BirdStamp,
  BrassArrow,
  BrassBook,
  BrassChevron,
  BrassClose,
  BrassMic,
  BrassTag,
  CategoryThumb,
  Envelope,
  GinkgoLeaf,
  IdCardPrint,
  LuggageLabel,
  Magnifier,
  PostageStamp,
  PressedFlower,
  TearCalendar,
  TramTicket,
  WaxSeal,
} from '../../components/artefacts';
import { ArtefactTile } from '../../components/ArtefactTile';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { ListRow } from '../../components/ListRow';
import { NoticeBanner } from '../../components/NoticeBanner';
import { PageHeader } from '../../components/PageHeader';
import { PaperCard } from '../../components/PaperCard';
import { SectionLabel } from '../../components/SectionLabel';
import { StatusStamp } from '../../components/StatusStamp';
import { TicketDivider } from '../../components/TicketDivider';
import type { LocationCategory } from '../../data/types';

const SAMPLE_CATEGORIES: readonly LocationCategory[] = [
  'academic',
  'food',
  'medical',
  'hostel',
  'admin',
  'gate',
  'transport',
  'sports',
  'facility',
  'other',
];

/**
 * Route-less Paper & Ink component and artefact gallery for visual inspection.
 * Mount manually in a dev route or story if needed.
 */
export function DevGallery() {
  const [activeChip, setActiveChip] = useState('all');

  return (
    <div className="pi-portal-root" lang="en">
      <ArtefactDefs />
      <div className="pi-column pi-navy-canvas">
        <div className="pi-column-inner pi-column-inner--no-nav space-y-6">
          <PageHeader
            kicker="DEV GALLERY · PAPER & INK"
            title="shared components"
            lowercaseTitle
            rightSlot={
              <>
                <Magnifier size={30} />
                <TearCalendar size={32} day={9} month="DEC" />
              </>
            }
          />

          <NoticeBanner severity="info" text="Info notice with navy translucent corner tape." />
          <NoticeBanner severity="warning" text="Warning notice with terracotta corner tape." />

          <PaperCard notched>
            <div className="flex items-baseline justify-between pb-3">
              <h2 className="pi-card-title">Paper Card &amp; Chips</h2>
              <span className="pi-card-count pi-en-upper">5 STATES</span>
            </div>

            <div className="flex flex-wrap gap-2 pb-1">
              {['all', 'academic', 'food', 'hostel'].map((c) => (
                <Chip key={c} active={activeChip === c} onClick={() => setActiveChip(c)}>
                  {c}
                </Chip>
              ))}
            </div>

            <TicketDivider />

            <div className="flex flex-wrap gap-2 py-2">
              <StatusStamp state="open" label="Open" />
              <StatusStamp state="closing_soon" label="Closes 15m" />
              <StatusStamp state="closed" label="Closed" />
              <StatusStamp state="override_closed" label="Closed today" />
              <StatusStamp state="no_timings" label="Timings not available" />
            </div>

            <ListRow
              leading={<CategoryThumb category="academic" locationId="LIB-MAIN" />}
              meta="BLOCK C · FIRST FLOOR"
              title="Central Library"
              tag="study"
              trailing={<StatusStamp state="open" label="Open" />}
            />
            <ListRow
              featured
              leading={<CategoryThumb category="food" locationId="CANTEEN-1" />}
              meta="BLOCK B · GROUND FLOOR"
              title="Main Canteen"
              tag="meals"
              trailing={<StatusStamp state="closing_soon" label="Closes 20m" />}
            />

            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="primary">Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="danger">Call / Danger</Button>
            </div>
          </PaperCard>

          <PaperCard>
            <h2 className="pi-card-title pb-3">Category Thumbnails (52px)</h2>
            <div className="grid grid-cols-5 gap-2">
              {SAMPLE_CATEGORIES.map((cat) => (
                <div key={cat} className="flex flex-col items-center gap-1">
                  <CategoryThumb category={cat} />
                  <span className="pi-mono text-[10px] text-[var(--ink-muted)]">{cat}</span>
                </div>
              ))}
            </div>
          </PaperCard>

          <PaperCard>
            <h2 className="pi-card-title pb-3">Nav &amp; Brass Artefacts</h2>
            <div className="flex flex-wrap items-center gap-4">
              <PressedFlower size={42} />
              <BrassBook size={42} />
              <PostageStamp size={42} />
              <BrassTag size={42} />
              <WaxSeal size={50} />
              <BrassChevron size={26} />
              <BrassClose size={26} />
              <BrassMic size={26} />
              <BrassArrow size={24} />
            </div>
          </PaperCard>

          <section className="space-y-3">
            <SectionLabel label="ARTEFACT TILES" actionLabel="see all" onActionClick={() => {}} />
            <div className="pi-hscroll">
              <ArtefactTile
                tiltIndex={0}
                artefact={<TramTicket size={98} />}
                caption="OPEN · UNTIL 5 PM"
                title="Fee Counter"
              />
              <ArtefactTile
                tiltIndex={1}
                artefact={<BirdStamp size={84} />}
                caption="OPEN · UNTIL 8 PM"
                title="Central Library"
              />
              <ArtefactTile
                tiltIndex={2}
                artefact={<GinkgoLeaf size={84} />}
                caption="PARENT GUIDE"
                title="Parent"
              />
              <ArtefactTile
                tiltIndex={0}
                artefact={<Envelope size={96} />}
                caption="APPLICANT"
                title="Applicant"
              />
              <ArtefactTile
                tiltIndex={1}
                artefact={<LuggageLabel size={96} />}
                caption="VISITOR"
                title="Visitor"
              />
              <ArtefactTile
                tiltIndex={2}
                artefact={<IdCardPrint size={96} />}
                caption="STUDENT"
                title="Student"
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default DevGallery;
