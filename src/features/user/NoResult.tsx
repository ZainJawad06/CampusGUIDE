import { Envelope } from '../../components/artefacts';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { PaperCard } from '../../components/PaperCard';
import { useUserT } from './hooks/useUserT';

export interface NoResultProps {
  query: string;
  onSelectSuggestion: (suggestion: string) => void;
  onReportMissing: () => void;
}

/**
 * C3. Zero-result search state with centred empty Envelope artefact, suggestion chips,
 * and a primary "Report missing info" button.
 */
export function NoResult({ query, onSelectSuggestion, onReportMissing }: NoResultProps) {
  const { ut, utList, language } = useUserT();
  const suggestions = utList('portal.search.suggestions');

  return (
    <PaperCard as="section" ariaLabelledBy="no-result-heading" className="text-center">
      <div className="flex flex-col items-center gap-4 py-3">
        <Envelope size={96} />

        <div className="space-y-1.5">
          <h2
            id="no-result-heading"
            lang={language}
            className="pi-serif pi-en-lower text-[26px] leading-tight text-[var(--ink)]"
          >
            {ut('portal.search.noResultTitle')}
          </h2>
          {query ? (
            <p className="pi-mono text-[12px] text-[var(--ink-muted)] break-words">
              “{query}”
            </p>
          ) : null}
          <p
            lang={language}
            className="pi-mono mx-auto max-w-[300px] text-[13px] leading-relaxed text-[var(--ink-muted)]"
          >
            {ut('portal.search.noResultBody')}
          </p>
        </div>

        {suggestions.length > 0 ? (
          <div className="w-full space-y-2 pt-1">
            <p lang={language} className="pi-row-meta pi-en-upper">
              {ut('portal.search.suggestionsLabel')}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {suggestions.map((term) => (
                <Chip key={term} lang={language} onClick={() => onSelectSuggestion(term)}>
                  {term}
                </Chip>
              ))}
            </div>
          </div>
        ) : null}

        <div className="w-full pt-2">
          <Button fullWidth variant="primary" onClick={onReportMissing}>
            {ut('portal.search.reportMissing')}
          </Button>
        </div>
      </div>
    </PaperCard>
  );
}

export default NoResult;
