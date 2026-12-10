import { PaperCard } from '../../components/PaperCard';
import { TicketDivider } from '../../components/TicketDivider';
import { getText } from '../../data/schemas';
import type { LocationDocument } from '../../data/types';
import { useUserT } from './hooks/useUserT';

export interface CarryCardProps {
  documents: readonly LocationDocument[];
  /** When true (inside Checklist), rows toggle local "packed" ticks. Non-interactive on LocationCard. */
  interactive?: boolean;
  /** Key prefix for packed persistence (e.g. step locationId). */
  itemKeyPrefix?: string;
  packedKeys?: readonly string[];
  onTogglePacked?: (key: string) => void;
  /** Compact variant when nested inside an expanded checklist accordion. */
  embedded?: boolean;
}

/**
 * C4b. Reusable What-to-carry ticket-style block (Feature 5).
 * Appears near the top of LocationCard and inside expanded Checklist steps.
 */
export function CarryCard({
  documents,
  interactive = false,
  itemKeyPrefix = 'doc',
  packedKeys = [],
  onTogglePacked,
  embedded = false,
}: CarryCardProps) {
  const { ut, language } = useUserT();

  const isInteractive = Boolean(interactive && onTogglePacked);
  const packedCount = isInteractive
    ? documents.filter((_, idx) => packedKeys.includes(`${itemKeyPrefix}:${idx}`)).length
    : 0;

  const innerContent = (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <h2 lang={language} className="pi-card-title pi-en-lower">
          {ut('portal.carry.title')}
        </h2>
        {documents.length > 0 ? (
          <span className="pi-card-count pi-en-upper">
            {isInteractive ? `${packedCount}/${documents.length}` : documents.length}
          </span>
        ) : null}
      </div>

      <TicketDivider />

      {documents.length === 0 ? (
        <p lang={language} className="pi-mono py-1 text-[13px] text-[var(--ink-muted)]">
          {ut('portal.carry.empty')}
        </p>
      ) : (
        <ul className="space-y-2.5 pt-1">
          {documents.map((doc, idx) => {
            const label = getText(doc.label, language);
            const note = doc.note ? getText(doc.note, language) : '';
            const key = `${itemKeyPrefix}:${idx}`;
            const isPacked = packedKeys.includes(key);

            if (interactive && onTogglePacked) {
              return (
                <li key={key}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isPacked}
                    onClick={() => onTogglePacked(key)}
                    aria-label={ut('portal.carry.packedLabel', { item: label })}
                    className="flex min-h-[44px] w-full cursor-pointer items-start gap-3 rounded-md border-none bg-transparent px-1 py-1.5 text-left hover:bg-black/[0.03]"
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[3px] border text-[11px] font-bold transition-colors ${
                        isPacked
                          ? 'border-[var(--navy-700)] bg-[var(--navy-700)] text-[var(--paper-soft)]'
                          : 'border-[var(--navy-700)] bg-[var(--paper-soft)] text-transparent'
                      }`}
                    >
                      ✓
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        lang={language}
                        className={`pi-mono block text-[14px] leading-snug break-words ${
                          isPacked ? 'text-[var(--ink-muted)] line-through' : 'text-[var(--ink)]'
                        }`}
                      >
                        {label}
                      </span>
                      {note ? (
                        <span
                          lang={language}
                          className="pi-mono mt-0.5 block text-[12px] text-[var(--ink-muted)] break-words"
                        >
                          {note}
                        </span>
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            }

            return (
              <li key={key} className="flex items-start gap-3 py-0.5">
                <span
                  aria-hidden="true"
                  className="mt-1 inline-block h-[14px] w-[14px] shrink-0 rounded-[2px] border border-[var(--navy-700)] bg-[var(--paper-soft)]"
                />
                <div className="min-w-0 flex-1">
                  <p
                    lang={language}
                    className="pi-mono text-[14px] leading-snug text-[var(--ink)] break-words"
                  >
                    {label}
                  </p>
                  {note ? (
                    <p
                      lang={language}
                      className="pi-mono mt-0.5 text-[12px] text-[var(--ink-muted)] break-words"
                    >
                      {note}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );

  if (embedded) {
    return (
      <div className="rounded-[10px] border border-[var(--paper-edge)] bg-[var(--paper-soft)] p-3.5">
        {innerContent}
      </div>
    );
  }

  return (
    <PaperCard notched as="section" ariaLabel={ut('portal.carry.title')}>
      {innerContent}
    </PaperCard>
  );
}

export default CarryCard;
