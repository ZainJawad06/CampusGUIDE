import { useEffect, useMemo, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { useActiveDataset } from '../../app/layout';
import { ArtefactIllustration, getArtefactKindForLocation } from '../../components/artefacts';
import { ArtefactTile } from '../../components/ArtefactTile';
import { Button } from '../../components/Button';
import { NotFoundView } from '../../components/NotFoundView';
import { NoticeBanner } from '../../components/NoticeBanner';
import { PageHeader } from '../../components/PageHeader';
import { PaperCard } from '../../components/PaperCard';
import { SectionLabel } from '../../components/SectionLabel';
import { StatusStamp } from '../../components/StatusStamp';
import { getText } from '../../data/schemas';
import { isVerifiedDisplayPhone } from '../../data/sanitize';
import type { Location } from '../../data/types';
import { getOpenStatus, useCampusNow, useOpenStatus } from '../../lib/hours';
import CarryCard from './CarryCard';
import FeedbackSheet from './FeedbackSheet';
import { shouldShowLanguageChooser, useLocationPackedTicks } from './hooks/usePortalPrefs';
import { formatShortDate, formatStatusLabel, useUserT } from './hooks/useUserT';
import LanguageChooser from './LanguageChooser';
import { PortalShell } from './PortalShell';
import { cacheEmergencyContacts } from './services/emergencyCache';

/**
 * Location card (/c/:datasetId/l/:locationId) — responsive 2-column detail workspace
 * on laptop/desktop (status & about left; carry checklist & contacts right) + nearby grid below.
 */
export function LocationCard() {
  const { locationId = '' } = useParams<{ locationId: string }>();
  const dataset = useActiveDataset();
  const routerLocation = useLocation();
  const { ut, language } = useUserT();

  const [showChooser, setShowChooser] = useState<boolean>(() =>
    shouldShowLanguageChooser(dataset.config.languages, true, routerLocation.search),
  );
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const nowDate = useCampusNow();
  const nowMs = nowDate.getTime();

  const datasetId = dataset.config.id;
  const campusName = getText(dataset.config.name, language);
  const basePath = `/c/${datasetId}`;
  const normalizedId = locationId.toUpperCase();
  const { packedKeys, togglePacked } = useLocationPackedTicks(datasetId);

  useEffect(() => {
    cacheEmergencyContacts(datasetId, dataset.emergency);
  }, [datasetId, dataset.emergency]);

  const location = useMemo(
    () => dataset.locations.find((loc) => !loc.deleted && loc.id === normalizedId) ?? null,
    [dataset.locations, normalizedId],
  );

  const status = useOpenStatus(location, dataset.overrides);

  const activeLocationNotices = useMemo(() => {
    if (!location) return [];
    return dataset.notices.filter((n) => {
      if (n.locationId !== location.id) return false;
      const start = Date.parse(n.startAt);
      const end = Date.parse(n.endAt);
      return !Number.isNaN(start) && !Number.isNaN(end) && nowMs >= start && nowMs <= end;
    });
  }, [dataset.notices, location, nowMs]);

  const nearbyLocations = useMemo(() => {
    if (!location) return [];
    const map = new Map<string, Location>(
      dataset.locations.filter((l) => !l.deleted).map((l) => [l.id, l]),
    );
    return location.nearbyIds
      .map((id) => map.get(id))
      .filter((loc): loc is Location => Boolean(loc));
  }, [dataset.locations, location]);

  if (showChooser) {
    return (
      <LanguageChooser
        campusName={campusName}
        onSelectComplete={() => setShowChooser(false)}
      />
    );
  }

  if (!location) {
    return (
      <NotFoundView
        title={ut('errors.locationNotFoundTitle')}
        message={`${ut('errors.locationNotFoundBody', { locationId: normalizedId })} ${ut('portal.location.notFoundSuggestions')}`}
        homeTo={`${basePath}/search`}
        homeLabel={ut('nav.search')}
      />
    );
  }

  const verifiedDate = formatShortDate(
    location.verifiedAt ?? dataset.meta.publishedAt ?? location.updatedAt,
    language,
  );
  const verifiedBy = location.verifiedBy ?? dataset.config.supervisor?.name;
  const reviewedDept = location.reviewedBy?.[language];
  const fullStatusCaption = formatStatusLabel(status, ut, language, 'caption');
  const compactStatusLabel = formatStatusLabel(status, ut, language, 'compact');
  const verifiedContacts = location.contacts.filter((c) =>
    isVerifiedDisplayPhone(c.phone, dataset.config.isDemo),
  );

  return (
    <PortalShell
      datasetId={datasetId}
      activeTab="none"
      backdrop="gradient"
      campusName={campusName}
      onChangeLanguage={() => setShowChooser(true)}
    >
      <PageHeader
        backTo={basePath}
        backLabel={ut('location.backToHome')}
        title={getText(location.name, language)}
        subtitle={getText(location.whereText, language)}
        titleId="location-name"
        lang={language}
      />

      <article aria-labelledby="location-name" className="space-y-5">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          {/* Left Column (7 cols): Live status, Notices, About */}
          <div className="space-y-5 lg:col-span-7">
            <PaperCard as="section" ariaLabel={ut('location.timingsLabel')}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <StatusStamp state={status.state} label={compactStatusLabel} lang={language} />
                <p lang={language} className="pi-tabular text-[13.5px] font-bold text-[var(--ink)]">
                  {fullStatusCaption}
                </p>
              </div>

              {status.reason ? (
                <p
                  lang={language}
                  className="mt-3 rounded-xl bg-[var(--paper-soft)] px-3.5 py-2 text-[12.5px] font-medium text-[var(--terracotta-ink)]"
                >
                  {getText(status.reason, language)}
                </p>
              ) : null}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--paper-edge)] pt-3">
                <div className="pi-postmark">
                  <span aria-hidden="true" className="pi-postmark__ring">
                    ✓
                  </span>
                  <span lang={language}>
                    {verifiedBy
                      ? ut('portal.location.verifiedOn', { date: verifiedDate, by: verifiedBy })
                      : ut('portal.location.verifiedFallback', { date: verifiedDate })}
                  </span>
                </div>

                {reviewedDept ? (
                  <span lang={language} className="pi-tag font-semibold text-[var(--olive-ink)]">
                    {ut('portal.location.reviewedBy', { dept: reviewedDept })}
                  </span>
                ) : null}
              </div>
            </PaperCard>

            {activeLocationNotices.length > 0 ? (
              <div className="space-y-2.5">
                {activeLocationNotices.map((notice) => (
                  <NoticeBanner
                    key={notice.id}
                    text={getText(notice.text, language)}
                    severity={notice.severity}
                    lang={language}
                  />
                ))}
              </div>
            ) : null}

            {location.description ? (
              <PaperCard as="section" ariaLabel={ut('portal.location.about')}>
                <h2 lang={language} className="pi-card-title pb-2">
                  {ut('portal.location.about')}
                </h2>
                <p
                  lang={language}
                  className="text-[15.5px] leading-[1.7] text-[var(--ink)] break-words"
                >
                  {getText(location.description, language)}
                </p>
              </PaperCard>
            ) : null}
          </div>

          {/* Right Column (5 cols): What to Carry, Contacts, Report Problem */}
          <div className="space-y-5 lg:col-span-5">
            {location.documents.length > 0 ? (
              <CarryCard
                documents={location.documents}
                interactive
                itemKeyPrefix={location.id}
                packedKeys={packedKeys}
                onTogglePacked={togglePacked}
              />
            ) : null}

            {verifiedContacts.length > 0 ? (
              <PaperCard as="section" ariaLabel={ut('portal.location.contacts')}>
                <h2 lang={language} className="pi-card-title pb-3">
                  {ut('portal.location.contacts')}
                </h2>
                <div className="space-y-3">
                  {verifiedContacts.map((contact, idx) => (
                    <div
                      key={`${contact.phone}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--paper-edge)] bg-[var(--paper-card)] p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          lang={language}
                          className="text-[15px] font-semibold leading-snug text-[var(--ink)] break-words"
                        >
                          {getText(contact.label, language)}
                        </p>
                        <p className="pi-tabular text-[13px] text-[var(--ink-muted)]">
                          {contact.phone}
                        </p>
                      </div>
                      <Button
                        href={`tel:${contact.phone.replace(/\s+/g, '')}`}
                        variant="danger"
                        aria-label={`${ut('portal.location.call')} ${getText(contact.label, language)}`}
                      >
                        {ut('portal.location.call')}
                      </Button>
                    </div>
                  ))}
                </div>
              </PaperCard>
            ) : null}

            <PaperCard className="pi-card--warm text-center">
              <Button variant="secondary" fullWidth onClick={() => setFeedbackOpen(true)}>
                {ut('portal.location.reportProblem')}
              </Button>
            </PaperCard>
          </div>
        </div>

        {/* Nearby Places Grid / Scroll */}
        {nearbyLocations.length > 0 ? (
          <PaperCard as="section" ariaLabel={ut('portal.location.nearby')} className="space-y-3">
            <SectionLabel label={ut('portal.location.nearby')} lang={language} />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {nearbyLocations.map((near, idx) => {
                const nearStatus = getOpenStatus(near, dataset.overrides, nowDate);
                return (
                  <ArtefactTile
                    key={near.id}
                    to={`${basePath}/l/${near.id}`}
                    tiltIndex={idx}
                    lang={language}
                    artefact={
                      <ArtefactIllustration kind={getArtefactKindForLocation(near)} size={72} />
                    }
                    caption={formatStatusLabel(nearStatus, ut, language, 'compact')}
                    title={getText(near.name, language)}
                  />
                );
              })}
            </div>
          </PaperCard>
        ) : null}
      </article>

      <FeedbackSheet
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        datasetId={datasetId}
        locationId={location.id}
      />
    </PortalShell>
  );
}

export default LocationCard;
