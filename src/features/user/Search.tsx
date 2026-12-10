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
import { getOpenStatus } from '../../lib/hours';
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
 * C3. Search screen — handles all 5 outcomes (single redirect, emergency situation,
 * situation/list, DidYouMean ambiguity, NoResult + debounced sanitized search logging)
 * plus Web Speech voice search and optional ?debug=voice matrix panel.
 */
export function Search() {
  const dataset = useActiveDataset();
  const dataService = useDataService();
  const navigate = useNavigate();
  const routerLocation = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { ut, language } = useUserT();

  const urlQuery = searchParams.get('q') ?? '';
  const debugVoice = searchParams.get('debug') === 'voice';

  const [prevUrlQuery, setPrevUrlQuery] = useState<string>(urlQuery);
  const [query, setQuery] = useState<string>(urlQuery);
  const [submittedQuery, setSubmittedQuery] = useState<string>(urlQuery);
  const [searchError, setSearchError] = useState<boolean>(false);
  const [feedbackOpen, setFeedbackOpen] = useState<boolean>(false);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  if (urlQuery !== prevUrlQuery) {
    setPrevUrlQuery(urlQuery);
    setQuery(urlQuery);
    setSubmittedQuery(urlQuery);
  }

  const inputRef = useRef<HTMLInputElement | null>(null);
  const autoNavigatedForRef = useRef<string>('');
  const loggedQueriesRef = useRef<Set<string>>(new Set());

  const datasetId = dataset.config.id;
  const basePath = `/c/${datasetId}`;

  useEffect(() => {
    cacheEmergencyContacts(datasetId, dataset.emergency);
  }, [datasetId, dataset.emergency]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Memoized multilingual search index across all languages in the dataset
  const searchIndex = useMemo(() => createSearchIndex(dataset), [dataset]);
  const nowDate = useMemo(() => new Date(nowTick), [nowTick]);

  const activeQuery = query.trim();

  const outcome: SearchOutcome | null = useMemo(() => {
    if (!activeQuery) return null;
    try {
      return runSearchWithIndex(activeQuery, searchIndex, { now: nowDate });
    } catch {
      return null;
    }
  }, [activeQuery, searchIndex, nowDate]);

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
    setSearchError(false);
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
        <div className="flex items-baseline justify-between gap-2 pb-1">
          <h2 lang={language} className="pi-card-title">
            {heading}
          </h2>
          <span className="pi-card-count pi-en-upper">{locs.length}</span>
        </div>

        <TicketDivider />

        <div>
          {locs.map((loc, idx) => {
            const status = getOpenStatus(loc, dataset.overrides, nowDate);
            return (
              <ListRow
                key={loc.id}
                to={`${basePath}/l/${loc.id}`}
                featured={highlightFirst && idx === 0}
                lang={language}
                leading={
                  <CategoryThumb
                    category={loc.category}
                    locationId={loc.id}
                    tags={loc.tags}
                  />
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
    <PortalShell datasetId={datasetId} activeTab="search" backdrop="gradient">
      <PageHeader
        backTo={basePath}
        backLabel={ut('portal.back')}
        title={ut('portal.search.headline')}
        lowercaseTitle
        titleId="search-title"
        lang={language}
      />

      {/* Autofocus paper search strip */}
      <form onSubmit={handleSubmit} role="search" className="mb-4 space-y-2">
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
              <BrassMic size={22} />
            </button>
          ) : null}

          <button
            type="submit"
            aria-label={ut('portal.searchSubmit')}
            className="inline-flex min-h-[40px] min-w-[40px] shrink-0 cursor-pointer items-center justify-center rounded-[9px] border-none bg-[var(--navy-700)] text-[var(--paper-soft)] transition-transform active:scale-95"
          >
            <BrassArrow size={18} />
          </button>
        </div>

        {voice.listening ? (
          <p role="status" className="pi-mono px-1 text-[12px] text-[var(--cream-text)]">
            {ut('portal.voice.listening')} ({voice.speechLang})
          </p>
        ) : null}

        {voiceErrorMessage ? (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--paper-edge)] bg-[var(--paper-soft)] px-3 py-2 pi-mono text-[12px] text-[var(--terracotta-ink)] shadow-xs"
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
          <p lang={language} className="pi-mono px-1 text-[11px] text-[var(--cream-muted)]">
            {ut('portal.voice.disclaimer')}
          </p>
        ) : null}
      </form>

      {/* Error state */}
      {searchError ? (
        <PaperCard className="space-y-3 text-center">
          <h2 className="pi-card-title">{ut('portal.search.errorTitle')}</h2>
          <p className="pi-mono text-[13px] text-[var(--ink-muted)]">
            {ut('portal.search.errorBody')}
          </p>
          <Button onClick={() => setSearchError(false)}>{ut('portal.retry')}</Button>
        </PaperCard>
      ) : null}

      {/* Idle state: show quick suggestions */}
      {!activeQuery && !searchError ? (
        <PaperCard as="section" ariaLabel={ut('portal.search.suggestionsLabel')}>
          <p lang={language} className="pi-mono text-[13px] leading-relaxed text-[var(--ink-muted)]">
            {ut('portal.search.idlePrompt')}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {['canteen', 'library', 'fee counter', 'lost my id', 'I feel dizzy'].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => handleSelectSuggestion(sample)}
                className="pi-chip"
              >
                {sample}
              </button>
            ))}
          </div>
        </PaperCard>
      ) : null}

      {/* Outcome: Single clear winner (shown while typing or if user pressed Back) */}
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
              className="rounded-[14px] border border-[var(--terracotta)] bg-[var(--terracotta)] p-4 text-[var(--cream-text)] shadow-[var(--shadow)]"
            >
              <h2 lang={language} className="pi-serif text-[24px] leading-tight text-[var(--cream-text)]">
                {ut('portal.search.urgentTitle')}
              </h2>
              <div className="mt-3 space-y-2">
                {sortedEmergency.slice(0, 3).map((em) => (
                  <a
                    key={em.id}
                    href={`tel:${em.phone.replace(/\s+/g, '')}`}
                    className="flex min-h-[54px] items-center justify-between gap-3 rounded-[10px] bg-[var(--paper-soft)] px-3.5 py-2.5 text-[var(--ink)] no-underline shadow-xs active:scale-[0.98]"
                  >
                    <span className="min-w-0">
                      <span lang={language} className="pi-serif block text-[17px] leading-snug break-words">
                        {getText(em.label, language)}
                      </span>
                      <span className="pi-mono block text-[12px] text-[var(--ink-muted)]">
                        {em.phone}
                      </span>
                    </span>
                    <span className="pi-mono pi-en-upper shrink-0 rounded-md bg-[var(--terracotta)] px-3 py-1.5 text-[12px] font-bold text-[var(--cream-text)]">
                      {ut('emergency.call')}
                    </span>
                  </a>
                ))}
              </div>
            </section>
          ) : null}

          {renderLocationList(
            outcome.locationIds,
            ut('portal.search.situationTitle'),
            true,
          )}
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

      {/* Dev-only voice test matrix recorder (hidden unless ?debug=voice) */}
      {debugVoice ? (
        <PaperCard className="mt-6 space-y-2" ariaLabel="Voice Debug Matrix">
          <h2 className="pi-mono text-[12px] font-bold uppercase text-[var(--navy-700)]">
            Voice Matrix Debug (?debug=voice)
          </h2>
          <p className="pi-mono text-[11px] text-[var(--ink-muted)]">
            Supported: {String(voice.supported)} · Active speechLang: {voice.speechLang}
          </p>
          {voice.matrixLog.length === 0 ? (
            <p className="pi-mono text-[11px] text-[var(--ink-muted)]">
              Tap the mic button to record browser × language results.
            </p>
          ) : (
            <ul className="space-y-1 pi-mono text-[11px]">
              {voice.matrixLog.map((row, idx) => (
                <li key={`${row.at}-${idx}`} className="border-t border-[var(--paper-edge)] pt-1">
                  [{row.status}] {row.lang} — {row.detail}
                </li>
              ))}
            </ul>
          )}
        </PaperCard>
      ) : null}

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
