import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useActiveDataset } from '../../app/layout';
import { BrassArrow, BrassMic, CategoryThumb } from '../../components/artefacts';
import { Button } from '../../components/Button';
import { ListRow } from '../../components/ListRow';
import { PageHeader } from '../../components/PageHeader';
import { PaperCard } from '../../components/PaperCard';
import { StatusStamp } from '../../components/StatusStamp';
import { TicketDivider } from '../../components/TicketDivider';
import { useDataService } from '../../data/provider';
import { getText } from '../../data/schemas';
import type { Location } from '../../data/types';
import { getOpenStatus, useCampusNow } from '../../lib/hours';
import { createSearchIndex, runSearchWithIndex, type SearchOutcome } from '../../lib/search';
import { sanitizeForLog } from '../../lib/search/sanitize';
import DidYouMean from './DidYouMean';
import FeedbackSheet from './FeedbackSheet';
import { formatStatusLabel, useUserT } from './hooks/useUserT';
import { useVoiceSearch } from './hooks/useVoiceSearch';
import NoResult from './NoResult';
import { PortalShell } from './PortalShell';
import { cacheEmergencyContacts } from './services/emergencyCache';

/**
 * Search screen — responsive 2-column workspace on laptop/desktop (results main + quick help/urgent rail),
 * clean single-column stack on mobile.
 */
export function Search() {
  const dataset = useActiveDataset();
  const dataService = useDataService();
  const navigate = useNavigate();
  const routerLocation = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { ut, language } = useUserT();

  const urlQuery = searchParams.get('q') ?? '';

  const [prevUrlQuery, setPrevUrlQuery] = useState<string>(urlQuery);
  const [query, setQuery] = useState<string>(urlQuery);
  const [submittedQuery, setSubmittedQuery] = useState<string>(urlQuery);
  const [retryNonce, setRetryNonce] = useState<number>(0);
  const [feedbackOpen, setFeedbackOpen] = useState<boolean>(false);
  const nowDate = useCampusNow();

  if (urlQuery !== prevUrlQuery) {
    setPrevUrlQuery(urlQuery);
    setQuery(urlQuery);
    setSubmittedQuery(urlQuery);
  }

  const inputRef = useRef<HTMLInputElement | null>(null);
  const autoNavigatedForRef = useRef<string>('');
  const loggedQueriesRef = useRef<Set<string>>(new Set());

  const datasetId = dataset.config.id;
  const campusName = getText(dataset.config.name, language);
  const basePath = `/c/${datasetId}`;

  useEffect(() => {
    cacheEmergencyContacts(datasetId, dataset.emergency);
  }, [datasetId, dataset.emergency]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Memoized multilingual search index keyed to dataset ID and bundle version
  const indexCacheKey = `${dataset.config.id}|${dataset.meta.version}|${dataset.locations.length}|${dataset.situations.length}|${dataset.ambiguity.length}`;
  const searchIndex = useMemo(() => createSearchIndex(dataset), [indexCacheKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeQuery = query.trim();

  const searchResult = useMemo<{ outcome: SearchOutcome | null; failed: boolean }>(() => {
    void retryNonce;
    if (!activeQuery) return { outcome: null, failed: false };
    try {
      return {
        outcome: runSearchWithIndex(activeQuery, searchIndex, { now: nowDate }),
        failed: false,
      };
    } catch {
      return { outcome: null, failed: true };
    }
  }, [activeQuery, searchIndex, nowDate, retryNonce]);

  const outcome = searchResult.outcome;
  const searchError = searchResult.failed;

  // Navigate straight to LocationCard on explicit submit when outcome is a single clear winner
  useEffect(() => {
    const cleanSubmitted = submittedQuery.trim();
    if (
      cleanSubmitted &&
      cleanSubmitted === activeQuery &&
      outcome?.outcome === 'single' &&
      autoNavigatedForRef.current !== `${cleanSubmitted}:${outcome.locationId}`
    ) {
      autoNavigatedForRef.current = `${cleanSubmitted}:${outcome.locationId}`;
      navigate(`${basePath}/l/${outcome.locationId}`, {
        state: { fromSearch: routerLocation.pathname + routerLocation.search },
      });
    }
  }, [submittedQuery, activeQuery, outcome, navigate, basePath, routerLocation]);

  // Debounced, sanitized, deduplicated logging for zero-result queries -> DataService
  useEffect(() => {
    if (!activeQuery || outcome?.outcome !== 'none') return;
    const timer = window.setTimeout(() => {
      const sanitized = sanitizeForLog(activeQuery);
      if (!sanitized) return;
      const dedupeKey = `${datasetId}:${language}:${sanitized.toLowerCase()}`;
      if (loggedQueriesRef.current.has(dedupeKey)) return;
      loggedQueriesRef.current.add(dedupeKey);
      void dataService
        .logSearch(datasetId, {
          query: sanitized,
          lang: language,
          createdAt: new Date().toISOString(),
          count: 1,
        })
        .catch(() => {
          // Never disrupt search UI when offline or rate-limited
        });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [activeQuery, outcome, datasetId, language, dataService]);

  const voice = useVoiceSearch({
    language,
    onTranscript: (text, isFinal) => {
      setQuery(text);
      if (isFinal) {
        setSubmittedQuery(text);
        setSearchParams(text.trim() ? { q: text.trim() } : {}, { replace: true });
      }
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    setSubmittedQuery(trimmed);
    setSearchParams(trimmed ? { q: trimmed } : {}, { replace: true });
    if (trimmed && outcome?.outcome === 'single') {
      navigate(`${basePath}/l/${outcome.locationId}`);
    }
  };

  const handleSelectSuggestion = (term: string) => {
    setQuery(term);
    setSubmittedQuery(term);
    setSearchParams({ q: term }, { replace: true });
  };

  const sortedEmergency = useMemo(
    () => [...dataset.emergency].sort((a, b) => a.order - b.order),
    [dataset.emergency],
  );

  const renderLocationList = (ids: readonly string[], heading: string, highlightFirst: boolean) => {
    const locs = ids
      .map((id) => searchIndex.locationMap.get(id))
      .filter((loc): loc is Location => Boolean(loc));

    if (locs.length === 0) {
      return (
        <NoResult
          query={activeQuery}
          onSelectSuggestion={handleSelectSuggestion}
          onReportMissing={() => setFeedbackOpen(true)}
        />
      );
    }

    return (
      <PaperCard notched as="section" ariaLabel={heading}>
        <div className="flex items-baseline justify-between gap-2 pb-2">
          <h2 lang={language} className="pi-card-title">
            {heading}
          </h2>
          <span className="pi-card-count pi-en-upper">{locs.length}</span>
        </div>

        <TicketDivider />

        <div className="space-y-2.5 pt-2">
          {locs.map((loc, idx) => {
            const status = getOpenStatus(loc, dataset.overrides, nowDate);
            return (
              <ListRow
                key={loc.id}
                to={`${basePath}/l/${loc.id}`}
                featured={highlightFirst && idx === 0}
                lang={language}
                leading={
                  <CategoryThumb category={loc.category} locationId={loc.id} tags={loc.tags} />
                }
                meta={getText(loc.whereText, language)}
                title={getText(loc.name, language)}
                tag={loc.tags[0]}
                trailing={
                  <StatusStamp
                    state={status.state}
                    label={formatStatusLabel(status, ut, language, 'compact')}
                    lang={language}
                  />
                }
              />
            );
          })}
        </div>
      </PaperCard>
    );
  };

  const voiceErrorMessage = voice.errorCode
    ? voice.errorCode === 'not-allowed'
      ? ut('portal.voice.errPermission')
      : voice.errorCode === 'no-speech'
        ? ut('portal.voice.errNoSpeech')
        : voice.errorCode === 'network'
          ? ut('portal.voice.errNetwork')
          : ut('portal.voice.errGeneric')
    : null;

  return (
    <PortalShell
      datasetId={datasetId}
      activeTab="search"
      backdrop="gradient"
      campusName={campusName}
    >
      <PageHeader
        backTo={basePath}
        backLabel={ut('portal.back')}
        title={ut('portal.search.headline')}
        lowercaseTitle
        titleId="search-title"
        lang={language}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-5 lg:col-span-8">
          {/* Autofocus rounded search strip */}
          <form onSubmit={handleSubmit} role="search" className="space-y-2">
            <div className="pi-search-strip pi-paper-surface">
              <label htmlFor="cg-search-input" className="sr-only">
                {ut('search.title')}
              </label>
              <input
                ref={inputRef}
                id="cg-search-input"
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (voice.errorCode) voice.clearError();
                }}
                placeholder={ut('portal.searchPlaceholder')}
                autoComplete="off"
              />

              {voice.supported ? (
                <button
                  type="button"
                  onClick={voice.toggleListening}
                  aria-label={voice.listening ? ut('portal.voice.stop') : ut('portal.voice.start')}
                  aria-pressed={voice.listening}
                  className={`pi-voice-btn ${voice.listening ? 'pi-voice-btn--listening' : ''}`}
                >
                  <BrassMic size={20} />
                </button>
              ) : null}

              <button
                type="submit"
                aria-label={ut('portal.searchSubmit')}
                className="inline-flex min-h-[40px] min-w-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-[var(--espresso)] text-[var(--espresso-text)] transition-transform hover:bg-[var(--espresso-hover)] active:scale-95"
              >
                <BrassArrow size={17} />
              </button>
            </div>

            {voice.listening ? (
              <p role="status" className="pi-mono px-2 text-[12px] text-[var(--ink)]">
                {ut('portal.voice.listening')} ({voice.speechLang})
              </p>
            ) : null}

            {voiceErrorMessage ? (
              <div
                role="status"
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--paper-edge)] bg-[var(--paper)] px-3.5 py-2 text-[12px] text-[var(--terracotta-ink)] shadow-xs"
              >
                <span>{voiceErrorMessage}</span>
                <button
                  type="button"
                  onClick={voice.clearError}
                  className="cursor-pointer border-none bg-transparent font-bold text-[var(--ink)] underline"
                >
                  {ut('portal.close')}
                </button>
              </div>
            ) : null}

            {voice.supported ? (
              <p lang={language} className="px-2 text-[11.5px] text-[var(--ink-muted)]">
                {ut('portal.voice.disclaimer')}
              </p>
            ) : null}
          </form>

          {/* Error state */}
          {searchError ? (
            <PaperCard className="space-y-3 text-center">
              <h2 className="pi-card-title">{ut('portal.search.errorTitle')}</h2>
              <p className="text-[13.5px] text-[var(--ink-muted)]">
                {ut('portal.search.errorBody')}
              </p>
              <Button onClick={() => setRetryNonce((n) => n + 1)}>{ut('portal.retry')}</Button>
            </PaperCard>
          ) : null}

          {/* Idle state: show quick suggestions */}
          {!activeQuery && !searchError ? (
            <PaperCard as="section" ariaLabel={ut('portal.search.suggestionsLabel')}>
              <h2 lang={language} className="pi-card-title pb-2">
                {ut('portal.search.suggestionsLabel')}
              </h2>
              <p
                lang={language}
                className="text-[13.5px] leading-relaxed text-[var(--ink-muted)]"
              >
                {ut('portal.search.idlePrompt')}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {['canteen', 'library', 'fee counter', 'lost my id', 'I feel dizzy'].map(
                  (sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => handleSelectSuggestion(sample)}
                      className="pi-chip"
                    >
                      {sample}
                    </button>
                  ),
                )}
              </div>
            </PaperCard>
          ) : null}

          {/* Outcome: Single clear winner */}
          {activeQuery && outcome?.outcome === 'single'
            ? renderLocationList([outcome.locationId], ut('portal.search.resultsTitle'), true)
            : null}

          {/* Outcome: Ambiguity ("did you mean...?") */}
          {activeQuery && outcome?.outcome === 'ambiguity' ? (
            <DidYouMean
              datasetId={datasetId}
              options={outcome.options}
              locationMap={searchIndex.locationMap}
              overrides={dataset.overrides}
              now={nowDate}
            />
          ) : null}

          {/* Outcome: Situation (with pinned terracotta emergency slip if isEmergency) */}
          {activeQuery && outcome?.outcome === 'situation' ? (
            <div className="space-y-4">
              {outcome.isEmergency ? (
                <section
                  aria-label={ut('portal.search.urgentTitle')}
                  className="rounded-[20px] border border-[var(--terracotta)] bg-[var(--terracotta)] p-5 text-[var(--cream-text)] shadow-[var(--shadow)]"
                >
                  <h2
                    lang={language}
                    className="text-[20px] font-bold leading-tight text-[var(--cream-text)]"
                  >
                    {ut('portal.search.urgentTitle')}
                  </h2>
                  <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {sortedEmergency.slice(0, 3).map((em) => (
                      <a
                        key={em.id}
                        href={`tel:${em.phone.replace(/\s+/g, '')}`}
                        className="flex min-h-[54px] items-center justify-between gap-3 rounded-[14px] bg-[var(--paper-card)] px-3.5 py-2.5 text-[var(--ink)] no-underline shadow-xs active:scale-[0.98]"
                      >
                        <span className="min-w-0">
                          <span
                            lang={language}
                            className="block text-[14.5px] font-semibold leading-snug break-words"
                          >
                            {getText(em.label, language)}
                          </span>
                          <span className="pi-tabular block text-[12px] text-[var(--ink-muted)]">
                            {em.phone}
                          </span>
                        </span>
                        <span className="shrink-0 rounded-lg bg-[var(--terracotta)] px-3 py-1.5 text-[12px] font-bold text-[var(--cream-text)]">
                          {ut('emergency.call')}
                        </span>
                      </a>
                    ))}
                  </div>
                </section>
              ) : null}

              {renderLocationList(outcome.locationIds, ut('portal.search.situationTitle'), true)}
            </div>
          ) : null}

          {/* Outcome: List */}
          {activeQuery && outcome?.outcome === 'list'
            ? renderLocationList(outcome.locationIds, ut('portal.search.resultsTitle'), true)
            : null}

          {/* Outcome: None */}
          {activeQuery && outcome?.outcome === 'none' ? (
            <NoResult
              query={activeQuery}
              onSelectSuggestion={handleSelectSuggestion}
              onReportMissing={() => setFeedbackOpen(true)}
            />
          ) : null}
        </div>

        {/* Desktop Contextual Rail (Right 4 cols) */}
        <aside className="space-y-4 lg:col-span-4">
          <PaperCard className="pi-card--warm space-y-3">
            <h2 className="pi-card-title text-[17px]">{ut('portal.search.suggestionsLabel')}</h2>
            <p className="text-[13px] leading-relaxed text-[var(--ink-muted)]">
              Can&apos;t find a building, office, or updated timing? Send an anonymous tip directly
              to the campus team.
            </p>
            <Button
              variant="secondary"
              fullWidth
              onClick={() => setFeedbackOpen(true)}
            >
              {ut('portal.search.reportMissing')}
            </Button>
          </PaperCard>

          {sortedEmergency.length > 0 ? (
            <PaperCard className="space-y-3">
              <h2 className="pi-card-title text-[17px]">{ut('emergency.title')}</h2>
              <div className="space-y-2">
                {sortedEmergency.slice(0, 2).map((em) => (
                  <a
                    key={em.id}
                    href={`tel:${em.phone.replace(/\s+/g, '')}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--paper-edge)] bg-[var(--paper-card)] px-3.5 py-2.5 text-[var(--ink)] no-underline transition-colors hover:border-[var(--terracotta)]"
                  >
                    <span className="min-w-0 truncate text-[13px] font-semibold">
                      {getText(em.label, language)}
                    </span>
                    <span className="pi-tabular shrink-0 text-[12px] font-bold text-[var(--terracotta-ink)]">
                      {em.phone}
                    </span>
                  </a>
                ))}
              </div>
              <Button to={`${basePath}/emergency`} variant="danger" fullWidth>
                {ut('emergency.buttonLabel')}
              </Button>
            </PaperCard>
          ) : null}
        </aside>
      </div>

      <FeedbackSheet
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        datasetId={datasetId}
        locations={dataset.locations}
        defaultType="other"
        initialMessage={activeQuery ? `Missing info for: ${activeQuery}` : ''}
      />
    </PortalShell>
  );
}

export default Search;
