import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { APP_NAME } from '../../app/constants';
import { useActiveDataset } from '../../app/layout';
import {
  BrassArrow,
  BrassMic,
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
import { getIndiaDateParts, getOpenStatus } from '../../lib/hours';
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
import { PortalShell, renderArtefact } from './PortalShell';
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
 * C2. CampusGuide Home screen — mirrors the reference screen section by section:
 * Header row -> Terracotta date line -> Serif headline -> Search strip ->
 * Notice banners -> "Today, on campus" notched Paper Card -> "YOUR FIRST DAY" on taupe gradient ->
 * Subtle metadata footer -> Floating Emergency Seal + Torn-paper Bottom Nav.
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
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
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
  const basePath = `/c/${datasetId}`;
  const savedRole = getSavedRole(datasetId);
  const { tickedIds } = useChecklistTicks(datasetId, savedRole);

  // Cache emergency contacts in memory on first load for offline Emergency screen
  useEffect(() => {
    cacheEmergencyContacts(datasetId, dataset.emergency);
  }, [datasetId, dataset.emergency]);

  // Keep live open statuses & India clock refreshed every 30s
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 30_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') setNowTick(Date.now());
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const voice = useVoiceSearch({
    language,
    onTranscript: (text, isFinal) => {
      setSearchInput(text);
      if (isFinal && text.trim()) {
        navigate(`${basePath}/search?q=${encodeURIComponent(text.trim())}`);
      }
    },
  });

  const nowDate = useMemo(() => new Date(nowTick), [nowTick]);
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

  // Next 3 unticked checklist steps if a role is chosen
  const nextChecklistSteps = useMemo(() => {
    if (!savedRole) return [];
    const journey = dataset.journeys.find((j) => j.role === savedRole);
    if (!journey) return [];
    const locMap = new Map<string, Location>(activeLocations.map((l) => [l.id, l]));
    return [...journey.steps]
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
      .slice(0, 3);
  }, [savedRole, dataset.journeys, activeLocations, tickedIds, dataset.overrides, nowDate]);

  if (showChooser) {
    return (
      <LanguageChooser
        campusName={getText(dataset.config.name, language)}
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
        return <IdCardPrint size={102} />;
      case 'parent':
        return <GinkgoLeaf size={86} />;
      case 'visitor':
        return <LuggageLabel size={100} />;
      case 'applicant':
        return <Envelope size={98} />;
    }
  };

  const updatedShort = formatShortDate(dataset.meta.publishedAt ?? dataset.meta.updatedAt, language);

  return (
    <PortalShell datasetId={datasetId} activeTab="home" backdrop="gradient">
      {/* 1. Header row: serif wordmark left; Magnifier & TearCalendar right */}
      <header className="flex items-center justify-between gap-3 pt-1 pb-2">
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
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full hover:bg-white/10"
          >
            <Magnifier size={34} />
          </Link>
          <div
            aria-label={dateLine}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center"
          >
            <TearCalendar size={36} day={indiaParts.day} month={shortMonth} />
          </div>
        </div>
      </header>

      {/* 2. Terracotta date line (Asia/Kolkata) */}
      <p lang={language} className="pi-date-line pi-en-upper-date mt-2">
        {dateLine}
      </p>

      {/* 3. Big lowercase serif headline */}
      <h1 lang={language} className="pi-headline pi-en-lower mt-2 mb-4">
        {ut('portal.homeHeadline')}
      </h1>

      {/* 4. Slim cream paper search strip */}
      <form onSubmit={handleSearchSubmit} role="search" className="mb-4">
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

        {voice.errorCode ? (
          <p
            role="status"
            className="mt-2 rounded-md border border-[var(--paper-edge)] bg-[var(--paper-soft)] px-3 py-1.5 pi-mono text-[12px] text-[var(--terracotta-ink)]"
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

      {/* 5. Active campus notice banners + dismissible PWA install prompt */}
      <PwaInstallBanner />
      {activeNotices.length > 0 ? (
        <div className="mb-4 space-y-2.5">
          {activeNotices.map((notice) => (
            <NoticeBanner
              key={notice.id}
              text={getText(notice.text, language)}
              severity={notice.severity}
              lang={language}
            />
          ))}
        </div>
      ) : null}

      {/* 6. Main Paper Card: "Today, on campus" with chips, notched TicketDivider, and live rows */}
      <PaperCard notched as="section" ariaLabelledBy="today-on-campus-title">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3">
          <h2 id="today-on-campus-title" lang={language} className="pi-card-title">
            {ut('portal.todayOnCampus')}
          </h2>
          <span lang={language} className="pi-card-count pi-en-upper">
            {ut('portal.openCount', { count: openNowCount })}
          </span>
        </div>

        <div className="pi-hscroll pb-2" role="group" aria-label={ut('location.categoryLabel')}>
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
          <p lang={language} className="pi-mono py-6 text-center text-[13px] text-[var(--ink-muted)]">
            {ut('home.noLocations')}
          </p>
        ) : (
          <div>
            {filteredRows.map(({ location: loc, status }) => (
              <ListRow
                key={loc.id}
                to={`${basePath}/l/${loc.id}`}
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
            ))}
          </div>
        )}

        {totalMatchingRows > 5 && !showAllRows ? (
          <div className="mt-1 border-t border-[var(--paper-edge)] pt-3 text-center">
            <button
              type="button"
              onClick={() => setShowAllRows(true)}
              lang={language}
              className="pi-mono inline-flex min-h-[44px] cursor-pointer items-center border-none bg-transparent px-3 text-[13px] font-bold text-[var(--navy-700)] underline underline-offset-4"
            >
              {ut('portal.seeAllPlaces')} ({totalMatchingRows})
            </button>
          </div>
        ) : null}
      </PaperCard>

      {/* 7. Section "YOUR FIRST DAY" on the warm taupe gradient */}
      <section aria-label={ut('portal.yourFirstDay')} className="mt-7 space-y-3">
        <SectionLabel
          label={ut('portal.yourFirstDay')}
          actionLabel={ut('portal.seeAll')}
          actionTo={savedRole ? `${basePath}/checklist/${savedRole}` : `${basePath}/checklist`}
          lang={language}
        />

        {savedRole && nextChecklistSteps.length > 0 ? (
          <div className="pi-hscroll pt-1">
            {nextChecklistSteps.map(({ step, location: loc, status }, idx) => (
              <ArtefactTile
                key={`${step.order}-${loc.id}`}
                to={`${basePath}/l/${loc.id}`}
                tiltIndex={idx}
                lang={language}
                artefact={renderArtefact(getArtefactKindForLocation(loc), 96)}
                caption={formatStatusLabel(status, ut, language, 'caption')}
                title={getText(loc.name, language)}
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-5 pt-1">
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
      </section>

      {/* 8. Subtle metadata footer */}
      <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--navy-700)]/20 pt-3 pi-mono text-[11px] text-[var(--ink-on-taupe)]">
        <span aria-live="polite">
          {!isOnline || dataset.meta.source === 'cache' || dataset.meta.source === 'bundled'
            ? updatedShort
              ? `${ut('portal.dataUpdatedShort', { date: updatedShort })} · ${ut('portal.offlineCopy')}`
              : ut('portal.offlineCopy')
            : updatedShort
              ? ut('portal.dataUpdatedShort', { date: updatedShort })
              : ''}
        </span>
        <Link
          to={`${basePath}/privacy`}
          className="inline-flex min-h-[36px] items-center text-[var(--navy-700)] underline underline-offset-2"
        >
          {ut('app.privacyNote')}
        </Link>
      </footer>
    </PortalShell>
  );
}

export default Home;
