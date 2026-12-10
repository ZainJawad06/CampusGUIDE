import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useActiveDataset } from '../../app/layout';
import { Button } from '../../components/Button';
import { PageHeader } from '../../components/PageHeader';
import { PaperCard } from '../../components/PaperCard';
import { TicketDivider } from '../../components/TicketDivider';
import { getText } from '../../data/schemas';
import { getLanguageMeta } from '../../i18n/languages';
import FeedbackSheet from './FeedbackSheet';
import { useUserT } from './hooks/useUserT';
import LanguageChooser from './LanguageChooser';
import { PortalShell } from './PortalShell';

const APP_VERSION = '0.1.0';

/**
 * More / Settings screen (/c/:datasetId/more and /c/:datasetId/privacy).
 * Responsive 2-column grid on laptop/desktop, single-column stack on mobile.
 */
export function More() {
  const dataset = useActiveDataset();
  const { ut, language } = useUserT();

  const [pickingLanguage, setPickingLanguage] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const datasetId = dataset.config.id;
  const campusName = getText(dataset.config.name, language);
  const basePath = `/c/${datasetId}`;
  const currentLangMeta = getLanguageMeta(language);
  const supervisor = dataset.config.supervisor;

  if (pickingLanguage) {
    return (
      <LanguageChooser
        campusName={campusName}
        onSelectComplete={() => setPickingLanguage(false)}
      />
    );
  }

  return (
    <PortalShell
      datasetId={datasetId}
      activeTab="more"
      backdrop="gradient"
      campusName={campusName}
      onChangeLanguage={() => setPickingLanguage(true)}
    >
      <PageHeader
        backTo={basePath}
        backLabel={ut('portal.back')}
        kicker={campusName}
        title={ut('portal.more.headline')}
        lowercaseTitle
        titleId="more-title"
        lang={language}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        {/* Language & Report a problem */}
        <PaperCard notched as="section" ariaLabel={ut('portal.more.headline')} className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3 py-1">
            <div className="min-w-0">
              <h2 lang={language} className="text-[18px] font-bold text-[var(--ink)]">
                {ut('portal.more.language')}
              </h2>
              <p className="text-[13px] text-[var(--ink-muted)]">
                {currentLangMeta.nativeLabel} ({currentLangMeta.englishLabel})
              </p>
            </div>
            <Button variant="secondary" onClick={() => setPickingLanguage(true)}>
              {ut('portal.more.changeLanguage')}
            </Button>
          </div>

          <TicketDivider />

          <div className="flex flex-wrap items-center justify-between gap-3 py-1">
            <div className="min-w-0 flex-1">
              <h2 lang={language} className="text-[18px] font-bold text-[var(--ink)]">
                {ut('portal.more.reportProblem')}
              </h2>
              <p
                lang={language}
                className="text-[12.5px] text-[var(--ink-muted)] break-words"
              >
                {ut('portal.more.reportSub')}
              </p>
            </div>
            <Button variant="primary" onClick={() => setFeedbackOpen(true)}>
              {ut('portal.feedback.submit')}
            </Button>
          </div>
        </PaperCard>

        {/* Contact the app supervisor (only rendered if present in dataset config) */}
        {supervisor ? (
          <PaperCard as="section" ariaLabel={ut('portal.more.supervisor')} className="space-y-3">
            <div>
              <h2 lang={language} className="pi-card-title pb-1">
                {ut('portal.more.supervisor')}
              </h2>
              <p className="text-[16px] font-semibold text-[var(--ink)]">{supervisor.name}</p>
              <p className="text-[13px] text-[var(--ink-muted)]">{supervisor.role}</p>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              {supervisor.phone ? (
                <Button
                  href={`tel:${supervisor.phone.replace(/\s+/g, '')}`}
                  variant="secondary"
                  className="flex-1"
                >
                  {supervisor.phone}
                </Button>
              ) : null}
              {supervisor.email ? (
                <Button href={`mailto:${supervisor.email}`} variant="secondary" className="flex-1">
                  {supervisor.email}
                </Button>
              ) : null}
            </div>
          </PaperCard>
        ) : null}

        {/* Privacy note */}
        <PaperCard id="privacy-note" as="section" ariaLabelledBy="privacy-title">
          <h2 id="privacy-title" lang={language} className="pi-card-title pb-2">
            {ut('portal.more.privacyTitle')}
          </h2>
          <p
            lang={language}
            className="text-[13.5px] leading-relaxed text-[var(--ink-muted)] break-words"
          >
            {ut('portal.more.privacyBody')}
          </p>
        </PaperCard>

        {/* App version & Admin portal link */}
        <PaperCard className="pi-card--warm">
          <div className="flex items-center justify-between gap-3 text-[13px] text-[var(--ink-muted)]">
            <span className="pi-tabular">
              {ut('portal.more.version')}: {APP_VERSION}
            </span>
            <Link
              to="/admin"
              className="inline-flex min-h-[44px] items-center font-bold text-[var(--espresso)] underline underline-offset-2"
            >
              {ut('nav.admin')}
            </Link>
          </div>
        </PaperCard>
      </div>

      <FeedbackSheet
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        datasetId={datasetId}
        locations={dataset.locations}
      />
    </PortalShell>
  );
}

export default More;
