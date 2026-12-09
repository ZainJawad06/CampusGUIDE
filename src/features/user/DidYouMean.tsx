import { Link } from 'react-router-dom';
import { PaperCard } from '../../components/PaperCard';
import { StatusStamp } from '../../components/StatusStamp';
import { TicketDivider } from '../../components/TicketDivider';
import { getText } from '../../data/schemas';
import type { AmbiguityOption, Location, Override } from '../../data/types';
import { getOpenStatus } from '../../lib/hours';
import { formatStatusLabel, useUserT } from './hooks/useUserT';

export interface DidYouMeanProps {
  datasetId: string;
  options: readonly AmbiguityOption[];
  locationMap: Map<string, Location>;
  overrides: readonly Override[];
  now?: Date;
}

/**
 * C3 / Feature 4. "did you mean...?" disambiguation view with perforated ticket-style option cards.
 */
export function DidYouMean({
  datasetId,
  options,
  locationMap,
  overrides,
  now,
}: DidYouMeanProps) {
  const { ut, language } = useUserT();
  const evalNow = now ?? new Date();

  return (
    <section aria-labelledby="did-you-mean-heading" className="space-y-4">
      <div className="space-y-1">
        <h2 id="did-you-mean-heading" lang={language} className="pi-headline pi-en-lower">
          {ut('portal.search.didYouMean')}
        </h2>
        <p lang={language} className="pi-mono text-[13px] text-[var(--cream-muted)]">
          {ut('portal.search.didYouMeanSub')}
        </p>
      </div>

      <div className="space-y-3">
        {options.map((opt) => {
          const loc = locationMap.get(opt.locationId);
          if (!loc) return null;
          const status = getOpenStatus(loc, overrides, evalNow);
          const statusLabel = formatStatusLabel(status, ut, language, 'compact');

          return (
            <Link
              key={opt.locationId}
              to={`/c/${datasetId}/l/${loc.id}`}
              className="block no-underline focus-visible:rounded-[14px]"
            >
              <PaperCard notched className="transition-transform active:scale-[0.985]">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3
                      lang={language}
                      className="pi-serif text-[22px] leading-snug text-[var(--ink)] break-words"
                    >
                      {getText(loc.name, language)}
                    </h3>
                    <p
                      lang={language}
                      className="pi-row-meta pi-en-upper mt-0.5 break-words"
                    >
                      {getText(loc.whereText, language)}
                    </p>
                  </div>
                  <div className="shrink-0 pt-0.5">
                    <StatusStamp state={status.state} label={statusLabel} lang={language} />
                  </div>
                </div>

                <TicketDivider />

                <p
                  lang={language}
                  className="pi-mono text-[14px] leading-relaxed text-[var(--ink)] break-words"
                >
                  {getText(opt.difference, language)}
                </p>
              </PaperCard>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export default DidYouMean;
