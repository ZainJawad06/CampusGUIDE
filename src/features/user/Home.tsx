import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { APP_NAME } from '../../app/constants';
import { useActiveDataset } from '../../app/layout';
import {
  ArtefactIllustration,
  BrassArrow,
  BrassMic,
  CampusBriefIllustration,
  CategoryThumb,
  Envelope,
  GinkgoLeaf,
  getArtefactKindForLocation,
  IdCardPrint,
  LuggageLabel,
  Magnifier,
  TearCalendar,
} from '../../components/artefacts';
import { ArtefactTile } from '../../components/ArtefactTile';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { ListRow } from '../../components/ListRow';
import { NoticeBanner } from '../../components/NoticeBanner';
import { PaperCard } from '../../components/PaperCard';
import { PwaInstallBanner } from '../../components/PwaInstallBanner';
import { SectionLabel } from '../../components/SectionLabel';
import { StatusStamp } from '../../components/StatusStamp';
import { TicketDivider } from '../../components/TicketDivider';
import { getText } from '../../data/schemas';
import type { Location, LocationCategory, UserRole } from '../../data/types';
import { getIndiaDateParts, getOpenStatus, useCampusNow } from '../../lib/hours';
import { CampusCalendarCard } from './components/CampusCalendarCard';
import { CampusPulseCard } from './components/CampusPulseCard';
import {
  getSavedRole,
  saveRole,
  shouldShowLanguageChooser,
  useChecklistTicks,
} from './hooks/usePortalPrefs';
import {
  formatIndiaDateLine,
  formatIndiaShortMonth,
  formatShortDate,
  formatStatusLabel,
  useUserT,
} from './hooks/useUserT';
import { useVoiceSearch } from './hooks/useVoiceSearch';
import LanguageChooser from './LanguageChooser';
import { PortalShell } from './PortalShell';
import { cacheEmergencyContacts } from './services/emergencyCache';

const ROLE_ARTEFACT_CONFIG: readonly {
  role: UserRole;
  subKey: string;
}[] = [
  { role: 'student', subKey: 'portal.roles.studentSub' },
  { role: 'parent', subKey: 'portal.roles.parentSub' },
  { role: 'visitor', subKey: 'portal.roles.visitorSub' },
  { role: 'applicant', subKey: 'portal.roles.applicantSub' },
];

/**
 * CampusGuide Home screen — responsive Bento workspace on laptop/desktop (>= 1024px)
 * and smooth single-column touch layout on mobile (< 768px).
 */
export function Home() {
  const dataset = useActiveDataset();
  const navigate = useNavigate();
  const routerLocation = useLocation();
  const { ut, language } = useUserT();

  const [showChooser, setShowChooser] = useState<boolean>(() =>
    shouldShowLanguageChooser(dataset.config.languages, false, routerLocation.search),
  );
  const [selectedCategory, setSelectedCategory] = useState<LocationCategory | 'all'>('all');
  const [showAllRows, setShowAllRows] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const nowDate = useCampusNow();
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const datasetId = dataset.config.id;
  const campusName = getText(dataset.config.name, language);
  const basePath = `/c/${datasetId}`;
  const savedRole = getSavedRole(datasetId);
  const { tickedIds } = useChecklistTicks(datasetId, savedRole);

  // Cache emergency contacts in memory on first load for offline Emergency screen
  useEffect(() => {
    cacheEmergencyContacts(datasetId, dataset.emergency);
  }, [datasetId, dataset.emergency]);

  const voice = useVoiceSearch({
    language,
    onTranscript: (text, isFinal) => {
      setSearchInput(text);
      if (isFinal && text.trim()) {
        navigate(`${basePath}/search?q=${encodeURIComponent(text.trim())}`);
      }
    },
  });

  const indiaParts = useMemo(() => getIndiaDateParts(nowDate), [nowDate]);
  const dateLine = useMemo(() => formatIndiaDateLine(nowDate, language), [nowDate, language]);
  const shortMonth = useMemo(() => formatIndiaShortMonth(nowDate, language), [nowDate, language]);

  const activeLocations = useMemo(
    () => dataset.locations.filter((loc) => !loc.deleted),
    [dataset.locations],
  );

  // Active campus-wide notices within [startAt, endAt]
  const activeNotices = useMemo(() => {
    const nowMs = nowDate.getTime();
    return dataset.notices.filter((n) => {
      if (n.locationId) return false;
      const start = Date.parse(n.startAt);
      const end = Date.parse(n.endAt);
      return !Number.isNaN(start) && !Number.isNaN(end) && nowMs >= start && nowMs <= end;
    });
  }, [dataset.notices, nowDate]);

  // Derive up to 4 categories present in data (plus 'all' = max 5 chips)
  const categoryChips = useMemo(() => {
    const counts = new Map<LocationCategory, number>();
    for (const loc of activeLocations) {
      counts.set(loc.category, (counts.get(loc.category) ?? 0) + 1);
    }
    const preferredOrder: LocationCategory[] = [
      'academic',
      'food',
      'admin',
      'hostel',
      'medical',
      'facility',
      'gate',
      'transport',
      'sports',
      'other',
    ];
    const present = preferredOrder.filter((cat) => (counts.get(cat) ?? 0) > 0);
    return present.slice(0, 4);
  }, [activeLocations]);

  // Compute live status for each location and sort open-now first
  const locationsWithStatus = useMemo(() => {
    const items = activeLocations.map((loc) => ({
      location: loc,
      status: getOpenStatus(loc, dataset.overrides, nowDate),
    }));
    const rank = (state: string) =>
      state === 'open' ? 0 : state === 'closing_soon' ? 1 : state === 'no_timings' ? 3 : 2;

    items.sort((a, b) => rank(a.status.state) - rank(b.status.state));
    return items;
  }, [activeLocations, dataset.overrides, nowDate]);

  const openNowCount = useMemo(
    () =>
      locationsWithStatus.filter(
        (item) => item.status.state === 'open' || item.status.state === 'closing_soon',
      ).length,
    [locationsWithStatus],
  );

  const filteredRows = useMemo(() => {
    const list =
      selectedCategory === 'all'
        ? locationsWithStatus
        : locationsWithStatus.filter((item) => item.location.category === selectedCategory);
    return showAllRows ? list : list.slice(0, 5);
  }, [locationsWithStatus, selectedCategory, showAllRows]);

  const totalMatchingRows = useMemo(
    () =>
      selectedCategory === 'all'
        ? locationsWithStatus.length
        : locationsWithStatus.filter((item) => item.location.category === selectedCategory).length,
    [locationsWithStatus, selectedCategory],
  );

  // Active role checklist summary & next 4 unticked steps
  const activeJourney = useMemo(() => {
    if (!savedRole) return null;
    return dataset.journeys.find((j) => j.role === savedRole) ?? null;
  }, [savedRole, dataset.journeys]);

  const checklistStats = useMemo(() => {
    if (!activeJourney) return { done: undefined, total: undefined };
    const total = activeJourney.steps.length;
    const done = activeJourney.steps.filter((s) =>
      tickedIds.includes(`${s.order}:${s.locationId}`),
    ).length;
    return { done, total };
  }, [activeJourney, tickedIds]);

  const nextChecklistSteps = useMemo(() => {
    if (!activeJourney) return [];
    const locMap = new Map<string, Location>(activeLocations.map((l) => [l.id, l]));
    return [...activeJourney.steps]
      .sort((a, b) => a.order - b.order)
      .filter((step) => !tickedIds.includes(`${step.order}:${step.locationId}`))
      .map((step) => {
        const loc = locMap.get(step.locationId);
        if (!loc) return null;
        return {
          step,
          location: loc,
          status: getOpenStatus(loc, dataset.overrides, nowDate),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .slice(0, 4);
  }, [activeJourney, activeLocations, tickedIds, dataset.overrides, nowDate]);

  if (showChooser) {
    return (
      <LanguageChooser
        campusName={campusName}
        onSelectComplete={() => setShowChooser(false)}
      />
    );
  }

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    navigate(q ? `${basePath}/search?q=${encodeURIComponent(q)}` : `${basePath}/search`);
  };

  const handleSelectRole = (role: UserRole) => {
    saveRole(datasetId, role);
    navigate(`${basePath}/checklist/${role}`);
  };

  const renderRoleArtefact = (role: UserRole) => {
    switch (role) {
      case 'student':
        return <IdCardPrint size={76} />;
      case 'parent':
        return <GinkgoLeaf size={66} />;
      case 'visitor':
        return <LuggageLabel size={74} />;
      case 'applicant':
        return <Envelope size={72} />;
    }
  };

  const updatedShort = formatShortDate(
    dataset.meta.publishedAt ?? dataset.meta.updatedAt,
    language,
  );
  const statusFooterLine =
    !isOnline || dataset.meta.source === 'cache' || dataset.meta.source === 'bundled'
      ? updatedShort
        ? `${ut('portal.dataUpdatedShort', { date: updatedShort })} · ${ut('portal.offlineCopy')}`
        : ut('portal.offlineCopy')
      : updatedShort
        ? ut('portal.dataUpdatedShort', { date: updatedShort })
        : '';

  return (
    <PortalShell
      datasetId={datasetId}
      activeTab="home"
      backdrop="gradient"
      campusName={campusName}
      onChangeLanguage={() => setShowChooser(true)}
    >
      {/* Mobile-only compact header bar (< 768px) */}
      <header className="flex items-center justify-between gap-3 pb-2 md:hidden">
        <div className="min-w-0">
          <Link to={basePath} className="pi-wordmark block no-underline">
            {APP_NAME}
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Link
            to={
              searchInput.trim()
                ? `${basePath}/search?q=${encodeURIComponent(searchInput.trim())}`
                : `${basePath}/search`
            }
            aria-label={ut('nav.search')}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full hover:bg-black/5"
          >
            <Magnifier size={30} />
          </Link>
          <div
            aria-hidden="true"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center"
          >
            <TearCalendar size={32} day={indiaParts.day} month={shortMonth} />
          </div>
        </div>
      </header>

      {/* Hero Greeting + Inline Search Strip (stacks on mobile, splits cleanly on laptop/desktop) */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 space-y-1">
          <p lang={language} className="pi-date-line pi-en-upper-date">
            {dateLine}
          </p>
          <h1 lang={language} className="pi-headline pi-en-lower">
            {ut('portal.homeHeadline')}
          </h1>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          role="search"
          className="w-full lg:max-w-[420px] lg:shrink-0"
        >
          <div className="pi-search-strip pi-paper-surface">
            <label htmlFor="cg-home-search" className="sr-only">
              {ut('nav.search')}
            </label>
            <input
              id="cg-home-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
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

          {voice.errorCode ? (
            <p
              role="status"
              className="mt-2 rounded-xl border border-[var(--paper-edge)] bg-[var(--paper)] px-3 py-1.5 text-[12px] text-[var(--terracotta-ink)]"
            >
              {voice.errorCode === 'not-allowed'
                ? ut('portal.voice.errPermission')
                : voice.errorCode === 'no-speech'
                  ? ut('portal.voice.errNoSpeech')
                  : voice.errorCode === 'network'
                    ? ut('portal.voice.errNetwork')
                    : ut('portal.voice.errGeneric')}
            </p>
          ) : null}
        </form>
      </div>

      {/* Dismissible PWA Install Prompt */}
      <PwaInstallBanner />

      {/* Main Responsive Bento Grid (1 column mobile -> 12-column asymmetrical dashboard on lg+) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN (5 cols on desktop): "Today, on campus" Live Directory */}
        <PaperCard
          notched
          as="section"
          ariaLabelledBy="today-on-campus-title"
          className="lg:col-span-5 flex flex-col"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3">
            <h2 id="today-on-campus-title" lang={language} className="pi-card-title">
              {ut('portal.todayOnCampus')}
            </h2>
            <span lang={language} className="pi-card-count pi-en-upper">
              {ut('portal.openCount', { count: openNowCount })}
            </span>
          </div>

          <div
            className="pi-hscroll pb-2 lg:flex-wrap lg:overflow-visible"
            role="group"
            aria-label={ut('location.categoryLabel')}
          >
            <Chip
              active={selectedCategory === 'all'}
              lang={language}
              onClick={() => {
                setSelectedCategory('all');
                setShowAllRows(false);
              }}
            >
              {ut('portal.allChip')}
            </Chip>
            {categoryChips.map((cat) => (
              <Chip
                key={cat}
                active={selectedCategory === cat}
                lang={language}
                onClick={() => {
                  setSelectedCategory(cat);
                  setShowAllRows(false);
                }}
              >
                {ut(`location.categories.${cat}`)}
              </Chip>
            ))}
          </div>

          <TicketDivider />

          {filteredRows.length === 0 ? (
            <p
              lang={language}
              className="py-8 text-center text-[13.5px] text-[var(--ink-muted)]"
            >
              {ut('home.noLocations')}
            </p>
          ) : (
            <div className="space-y-2.5 pt-1">
              {filteredRows.map(({ location: loc, status }) => (
                <ListRow
                  key={loc.id}
                  to={`${basePath}/l/${loc.id}`}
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
              ))}
            </div>
          )}

          {/* Bottom Timeline Actions */}
          <div className="mt-4 flex flex-col gap-2.5 pt-2">
            {totalMatchingRows > 5 && !showAllRows ? (
              <Button
                variant="secondary"
                fullWidth
                onClick={() => setShowAllRows(true)}
              >
                {ut('portal.seeAllPlaces')} ({totalMatchingRows})
              </Button>
            ) : showAllRows && totalMatchingRows > 5 ? (
              <Button
                variant="secondary"
                fullWidth
                onClick={() => setShowAllRows(false)}
              >
                Show fewer places
              </Button>
            ) : null}

            <Button to={`${basePath}/search`} variant="primary" fullWidth>
              {ut('search.title')}
            </Button>
          </div>
        </PaperCard>

        {/* RIGHT COLUMN (7 cols on desktop): Brief + Calendar, First-Day Journeys, Live Snapshot */}
        <div className="flex flex-col gap-5 lg:col-span-7">
          {/* Top Split Row: Brief for Today + Live Calendar */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-12 sm:items-stretch">
            {/* Brief for Today card (with warm terracotta bookmark ribbon & editorial artwork) */}
            <section
              aria-label="Campus brief"
              className="pi-card pi-card--warm relative flex flex-col justify-between overflow-hidden sm:col-span-7"
            >
              {/* Bookmark Ribbon accent */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-[54%] h-7 w-3.5 bg-[var(--terracotta)]/85"
                style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 74%, 0 100%)' }}
              />

              <div className="relative z-[2] max-w-[72%] space-y-2.5 sm:max-w-[66%]">
                <h2 lang={language} className="pi-card-title text-[20px]">
                  Brief for Today
                </h2>

                {activeNotices.length > 0 ? (
                  <div className="space-y-2">
                    {activeNotices.slice(0, 2).map((notice) => (
                      <NoticeBanner
                        key={notice.id}
                        text={getText(notice.text, language)}
                        severity={notice.severity}
                        lang={language}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-[13px] leading-relaxed text-[var(--ink-muted)]">
                    Explore live building hours, required documents, and verified campus contacts
                    across {campusName}.
                  </p>
                )}
              </div>

              <div className="relative z-[2] pt-4">
                <Link
                  to={savedRole ? `${basePath}/checklist/${savedRole}` : `${basePath}/checklist`}
                  className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-[var(--taupe-btn)] px-4 py-2 text-[12.5px] font-semibold text-white no-underline transition-colors hover:bg-[var(--taupe-btn-hover)]"
                >
                  {ut('portal.seeAll')}
                </Link>
              </div>

              {/* Editorial illustration tucked in lower-right */}
              <CampusBriefIllustration className="pointer-events-none absolute right-1 bottom-0 h-[132px] w-[152px] opacity-95 sm:h-[144px] sm:w-[166px]" />
            </section>

            {/* Live IST Calendar + Quick Language Card */}
            <div className="sm:col-span-5">
              <CampusCalendarCard
                nowDate={nowDate}
                language={language}
                languageTo={`${basePath}/more`}
                languageLabel={ut('app.languageLabel')}
              />
            </div>
          </div>

          {/* Middle Row: First-Day Journeys / Next Steps (4-column schedule grid) */}
          <PaperCard as="section" ariaLabel={ut('portal.yourFirstDay')}>
            <SectionLabel
              label={ut('portal.yourFirstDay')}
              actionLabel={ut('portal.seeAll')}
              actionTo={savedRole ? `${basePath}/checklist/${savedRole}` : `${basePath}/checklist`}
              lang={language}
            />

            {savedRole && nextChecklistSteps.length > 0 ? (
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {nextChecklistSteps.map(({ step, location: loc, status }, idx) => (
                  <ArtefactTile
                    key={`${step.order}-${loc.id}`}
                    to={`${basePath}/l/${loc.id}`}
                    tiltIndex={idx}
                    lang={language}
                    artefact={
                      <ArtefactIllustration kind={getArtefactKindForLocation(loc)} size={72} />
                    }
                    caption={formatStatusLabel(status, ut, language, 'compact')}
                    title={getText(loc.name, language)}
                  />
                ))}
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {ROLE_ARTEFACT_CONFIG.map(({ role, subKey }, idx) => (
                  <ArtefactTile
                    key={role}
                    onClick={() => handleSelectRole(role)}
                    tiltIndex={idx}
                    lang={language}
                    artefact={renderRoleArtefact(role)}
                    caption={ut(subKey)}
                    title={ut(`checklist.roles.${role}`)}
                  />
                ))}
              </div>
            )}
          </PaperCard>

          {/* Bottom Row: Campus Live Snapshot with Dual Progress Rings */}
          <CampusPulseCard
            openCount={openNowCount}
            totalCount={activeLocations.length}
            checklistDone={checklistStats.done}
            checklistTotal={checklistStats.total}
            statusLine={statusFooterLine}
            privacyTo={`${basePath}/more`}
            privacyLabel={ut('app.privacyNote')}
            language={language}
          />
        </div>
      </div>
    </PortalShell>
  );
}

export default Home;
