import { useEffect, useMemo } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { DEFAULT_DATASET_ID } from '../../app/constants';
import { BrassClose } from '../../components/artefacts';
import { Button } from '../../components/Button';
import { PaperCard } from '../../components/PaperCard';
import { getText } from '../../data/schemas';
import { isVerifiedDisplayPhone } from '../../data/sanitize';
import type { DatasetData, EmergencyContact } from '../../data/types';
import { useUserT } from './hooks/useUserT';
import { PortalShell } from './PortalShell';
import { cacheEmergencyContacts, getCachedEmergencyContacts } from './services/emergencyCache';

/**
 * Offline-resilient Emergency panel (/c/:datasetId/emergency).
 * Renders immediately from bundled/cached contacts with zero network dependency.
 */
export function Emergency() {
  const dataset = useOutletContext<DatasetData | undefined>();
  const { datasetId: paramId } = useParams<{ datasetId: string }>();
  const navigate = useNavigate();
  const { ut, language } = useUserT();

  const datasetId = dataset?.config.id ?? paramId ?? DEFAULT_DATASET_ID;
  const campusName = dataset ? getText(dataset.config.name, language) : undefined;
  const basePath = `/c/${datasetId}`;

  useEffect(() => {
    if (dataset?.emergency && dataset.emergency.length > 0) {
      cacheEmergencyContacts(datasetId, dataset.emergency);
    }
  }, [datasetId, dataset?.emergency]);

  const contacts: EmergencyContact[] = useMemo(() => {
    const allowDemo = dataset?.config.isDemo ?? datasetId === DEFAULT_DATASET_ID;
    const live = dataset?.emergency ?? [];
    const base =
      live.length > 0
        ? [...live].sort((a, b) => a.order - b.order)
        : getCachedEmergencyContacts(datasetId);
    return base.filter((c) => isVerifiedDisplayPhone(c.phone, allowDemo));
  }, [dataset?.config.isDemo, dataset?.emergency, datasetId]);

  const handleClose = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(basePath);
    }
  };

  return (
    <PortalShell
      datasetId={datasetId}
      activeTab="none"
      backdrop="solid"
      showBottomNav={false}
      showEmergencySeal={false}
      campusName={campusName}
    >
      <div className="mx-auto max-w-[1060px] space-y-6">
        <header className="flex items-start justify-between gap-4 rounded-[22px] border border-[var(--terracotta)]/25 bg-[var(--paper)] p-5 shadow-[var(--shadow)] sm:p-6">
          <div className="min-w-0 space-y-1.5">
            <p lang={language} className="text-[12.5px] font-bold text-[var(--terracotta-ink)]">
              {ut('emergency.title')}
            </p>
            <h1 id="emergency-title" lang={language} className="pi-headline pi-en-lower">
              {ut('portal.emergency.headline')}
            </h1>
            <p lang={language} className="text-[13px] text-[var(--ink-muted)]">
              {ut('portal.emergency.worksOffline')}
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label={ut('portal.close')}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--paper-edge)] bg-[var(--paper-soft)] text-[var(--ink)] transition-colors hover:border-[var(--espresso)]"
          >
            <BrassClose size={20} />
          </button>
        </header>

        {contacts.length === 0 ? (
          <PaperCard as="section" ariaLabelledBy="emergency-title" className="text-center">
            <p lang={language} className="py-6 text-[14px] text-[var(--ink-muted)]">
              {ut('portal.emergency.empty')}
            </p>
          </PaperCard>
        ) : (
          <section
            aria-labelledby="emergency-title"
            className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
          >
            {contacts.map((contact) => {
              const label = getText(contact.label, language);
              return (
                <PaperCard
                  key={contact.id}
                  className="flex min-h-[150px] flex-col justify-between gap-4"
                >
                  <div className="space-y-1">
                    <h2
                      lang={language}
                      className="text-[18px] font-bold leading-snug text-[var(--ink)] break-words"
                    >
                      {label}
                    </h2>
                    <p className="pi-tabular text-[15px] font-bold text-[var(--terracotta-ink)]">
                      {contact.phone}
                    </p>
                  </div>

                  <Button
                    href={`tel:${contact.phone.replace(/\s+/g, '')}`}
                    variant="danger"
                    fullWidth
                    aria-label={ut('portal.emergency.callNow', { phone: contact.phone })}
                    className="min-h-[48px] text-[14px]"
                  >
                    {ut('emergency.call')} · {contact.phone}
                  </Button>
                </PaperCard>
              );
            })}
          </section>
        )}
      </div>
    </PortalShell>
  );
}

export default Emergency;
