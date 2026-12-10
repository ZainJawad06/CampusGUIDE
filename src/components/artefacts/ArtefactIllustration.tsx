import type { ArtefactKind } from './artefactKinds';
import { BirdStamp } from './BirdStamp';
import { BrassBook } from './BrassBook';
import { Envelope } from './Envelope';
import { GinkgoLeaf } from './GinkgoLeaf';
import { IdCardPrint } from './IdCardPrint';
import { LuggageLabel } from './LuggageLabel';
import { PostageStamp } from './PostageStamp';
import { TramTicket } from './TramTicket';

export interface ArtefactIllustrationProps {
  kind: ArtefactKind;
  size?: number;
}

/** Renders the matching Paper & Ink physical artefact SVG for a location kind. */
export function ArtefactIllustration({ kind, size = 96 }: ArtefactIllustrationProps) {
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
