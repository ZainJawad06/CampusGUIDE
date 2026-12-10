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
 * C7. More screen (/c/:datasetId/more and /c/:datasetId/privacy).
 * Paper Card rows: Language switcher, Report a problem, App supervisor contact, Privacy note, App version.
 */
export function More() {
  const dataset = useActiveDataset();
  const { ut, language } = useUserT();

  const [pickingLanguage, setPickingLanguage] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const datasetId = dataset.config.id;
  const basePath = `/c/${datasetId}`;
  const currentLangMeta = getLanguageMeta(language);
  const supervisor = dataset.config.supervisor;

  if (pickingLanguage) {
    return (
      <LanguageChooser
        campusName={getText(dataset.config.name, language)}
        onSelectComplete={() => setPickingLanguage(false)}
      />
    );
  }

  return (
    <PortalShell datasetId={datasetId} activeTab="more" backdrop="gradient">
      <PageHeader
        backTo={basePath}
        backLabel={ut('portal.back')}
        kicker={getText(dataset.config.name, language)}
        title={ut('portal.more.headline')}
        lowercaseTitle
        titleId="more-title"
        lang={language}
      />

      <div className="space-y-4">
        {/* Language & Report a problem */}
        <PaperCard notched as="section" ariaLabel={ut('portal.more.headline')}>
          <div className="flex items-center justify-between gap-3 py-1">
            <div className="min-w-0">
              <h2 lang={language} className="pi-serif text-[20px] text-[var(--ink)]">
                {ut('portal.more.language')}
              </h2>
              <p className="pi-mono text-[13px] text-[var(--ink-muted)]">
                {currentLangMeta.nativeLabel} ({currentLangMeta.englishLabel})
              </p>
            </div>
            <Button variant="secondary" onClick={() => setPickingLanguage(true)}>
              {ut('portal.more.changeLanguage')}
            </Button>
          </div>

          <TicketDivider />

          <div className="flex items-center justify-between gap-3 py-1">
            <div className="min-w-0">
              <h2 lang={language} className="pi-serif text-[20px] text-[var(--ink)]">
                {ut('portal.more.reportProblem')}
              </h2>
              <p
                lang={language}
                className="pi-mono text-[12px] text-[var(--ink-muted)] break-words"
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
          <PaperCard as="section" ariaLabel={ut('portal.more.supervisor')}>
            <h2 lang={language} className="pi-card-title pb-2">
              {ut('portal.more.supervisor')}
            </h2>
            <p className="pi-serif text-[19px] text-[var(--ink)]">{supervisor.name}</p>
            <p className="pi-mono text-[12px] text-[var(--ink-muted)]">{supervisor.role}</p>

            <div className="mt-3 flex flex-wrap gap-2">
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
            className="pi-mono text-[13px] leading-relaxed text-[var(--ink-muted)] break-words"
          >
            {ut('portal.more.privacyBody')}
          </p>
        </PaperCard>

        {/* App version & Admin portal link */}
        <PaperCard>
          <div className="flex items-center justify-between gap-3 pi-mono text-[12px] text-[var(--ink-muted)]">
            <span>
              {ut('portal.more.version')}: {APP_VERSION}
            </span>
            <Link
              to="/admin"
              className="inline-flex min-h-[44px] items-center font-bold text-[var(--navy-700)] underline underline-offset-2"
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
