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
 * C5. Location card (/c/:datasetId/l/:locationId) — the QR landing page (Feature 6).
 * Ordered strictly per spec:
 *   1. Status stamp + Verified postmark + Reviewed-by trust marker
 *   2. Active location notices
 *   3. What to carry (near the top, before long description)
 *   4. Contacts with large tap-to-call buttons
 *   5. Description (17px serif)
 *   6. Nearby artefact tiles horizontal scroll
 *   7. "Report a problem with this card" opening FeedbackSheet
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
        campusName={getText(dataset.config.name, language)}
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

  return (
    <PortalShell datasetId={datasetId} activeTab="none" backdrop="gradient">
      <PageHeader
        backTo={basePath}
        backLabel={ut('location.backToHome')}
        title={getText(location.name, language)}
        subtitle={getText(location.whereText, language)}
        titleId="location-name"
        lang={language}
      />

      <article aria-labelledby="location-name" className="space-y-4">
        {/* 1. Status stamp + Verified postmark + Reviewed-by trust marker */}
        <PaperCard as="section" ariaLabel={ut('location.timingsLabel')}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <StatusStamp state={status.state} label={compactStatusLabel} lang={language} />
            <p lang={language} className="pi-mono text-[13px] font-bold text-[var(--ink)]">
              {fullStatusCaption}
            </p>
          </div>

          {status.reason ? (
            <p
              lang={language}
              className="mt-2.5 rounded-md bg-[var(--paper-soft)] px-3 py-2 pi-mono text-[12px] text-[var(--terracotta-ink)]"
            >
              {getText(status.reason, language)}
            </p>
          ) : null}

          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--paper-edge)] pt-3">
            <div className="pi-postmark">
              <span aria-hidden="true" className="pi-postmark__ring">
                ✓
              </span>
              <span lang={language} className="pi-en-upper">
                {verifiedBy
                  ? ut('portal.location.verifiedOn', { date: verifiedDate, by: verifiedBy })
                  : ut('portal.location.verifiedFallback', { date: verifiedDate })}
              </span>
            </div>

            {reviewedDept ? (
              <span
                lang={language}
                className="pi-tag text-[var(--olive-ink)] border-[var(--olive)]/40"
              >
                {ut('portal.location.reviewedBy', { dept: reviewedDept })}
              </span>
            ) : null}
          </div>
        </PaperCard>

        {/* 2. Active notices for this location */}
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

        {/* 3. What to carry (near top, before long description) */}
        {location.documents.length > 0 ? (
          <CarryCard
            documents={location.documents}
            interactive
            itemKeyPrefix={location.id}
            packedKeys={packedKeys}
            onTogglePacked={togglePacked}
          />
        ) : null}

        {/* 4. Contacts with large tap-to-call buttons */}
        {(() => {
          const verifiedContacts = location.contacts.filter((c) =>
            isVerifiedDisplayPhone(c.phone, dataset.config.isDemo),
          );
          if (verifiedContacts.length === 0) return null;
          return (
            <PaperCard as="section" ariaLabel={ut('portal.location.contacts')}>
              <h2 lang={language} className="pi-card-title pb-3">
                {ut('portal.location.contacts')}
              </h2>
              <div className="space-y-2.5">
                {verifiedContacts.map((contact, idx) => (
                  <div
                    key={`${contact.phone}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--paper-edge)] pt-3 first:border-t-0 first:pt-0"
                  >
                    <div className="min-w-0 flex-1">
                      <p
                        lang={language}
                        className="pi-serif text-[18px] leading-snug text-[var(--ink)] break-words"
                      >
                        {getText(contact.label, language)}
                      </p>
                      <p className="pi-mono text-[13px] text-[var(--ink-muted)]">{contact.phone}</p>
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
          );
        })()}

        {/* 5. Description (serif body, 17px, comfortable line-height) */}
        {location.description ? (
          <PaperCard as="section" ariaLabel={ut('portal.location.about')}>
            <h2 lang={language} className="pi-card-title pb-2">
              {ut('portal.location.about')}
            </h2>
            <p
              lang={language}
              className="pi-serif text-[17px] leading-[1.65] text-[var(--ink)] break-words"
            >
              {getText(location.description, language)}
            </p>
          </PaperCard>
        ) : null}

        {/* 6. Nearby row: horizontal scroll of small Artefact Tiles */}
        {nearbyLocations.length > 0 ? (
          <section aria-label={ut('portal.location.nearby')} className="pt-2 space-y-2.5">
            <SectionLabel label={ut('portal.location.nearby')} lang={language} />
            <div className="pi-hscroll pt-1">
              {nearbyLocations.map((near, idx) => {
                const nearStatus = getOpenStatus(near, dataset.overrides, nowDate);
                return (
                  <ArtefactTile
                    key={near.id}
                    to={`${basePath}/l/${near.id}`}
                    tiltIndex={idx}
                    lang={language}
                    artefact={
                      <ArtefactIllustration kind={getArtefactKindForLocation(near)} size={88} />
                    }
                    caption={formatStatusLabel(nearStatus, ut, language, 'compact')}
                    title={getText(near.name, language)}
                  />
                );
              })}
            </div>
          </section>
        ) : null}

        {/* 7. Report a problem with this card */}
        <div className="pt-2 text-center">
          <button
            type="button"
            onClick={() => setFeedbackOpen(true)}
            lang={language}
            className="pi-mono inline-flex min-h-[44px] cursor-pointer items-center border-none bg-transparent px-3 text-[13px] font-bold text-[var(--navy-700)] underline underline-offset-4"
          >
            {ut('portal.location.reportProblem')}
          </button>
        </div>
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
