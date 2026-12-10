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
 * C6. Full-screen navy Emergency panel (/c/:datasetId/emergency).
 * Works offline using bundled + cached emergency contacts with zero network dependency.
 */
export function Emergency() {
  const dataset = useOutletContext<DatasetData | undefined>();
  const { datasetId: paramId } = useParams<{ datasetId: string }>();
  const navigate = useNavigate();
  const { ut, language } = useUserT();

  const datasetId = dataset?.config.id ?? paramId ?? DEFAULT_DATASET_ID;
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
    >
      <header className="flex items-start justify-between gap-3 pb-4">
        <div className="min-w-0 space-y-2">
          <p lang={language} className="pi-date-line pi-en-upper-date">
            {ut('emergency.title')}
          </p>
          <h1 id="emergency-title" lang={language} className="pi-headline pi-en-lower">
            {ut('portal.emergency.headline')}
          </h1>
          <p lang={language} className="pi-mono text-[12px] text-[var(--cream-muted)]">
            {ut('portal.emergency.worksOffline')}
          </p>
        </div>

        <button
          type="button"
          onClick={handleClose}
          aria-label={ut('portal.close')}
          className="inline-flex min-h-[48px] min-w-[48px] shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-white/5 hover:bg-white/15"
        >
          <BrassClose size={24} />
        </button>
      </header>

      {contacts.length === 0 ? (
        <PaperCard as="section" ariaLabelledBy="emergency-title" className="mt-4 text-center">
          <p lang={language} className="pi-mono py-4 text-[14px] text-[var(--ink-muted)]">
            {ut('portal.emergency.empty')}
          </p>
        </PaperCard>
      ) : (
        <section aria-labelledby="emergency-title" className="space-y-3.5 pt-2">
          {contacts.map((contact) => {
            const label = getText(contact.label, language);
            return (
              <PaperCard key={contact.id} className="min-h-[64px]">
                <div className="space-y-3">
                  <div>
                    <h2
                      lang={language}
                      className="pi-serif text-[22px] leading-snug text-[var(--ink)] break-words"
                    >
                      {label}
                    </h2>
                    <p className="pi-mono mt-0.5 text-[15px] font-bold text-[var(--ink-muted)]">
                      {contact.phone}
                    </p>
                  </div>

                  <Button
                    href={`tel:${contact.phone.replace(/\s+/g, '')}`}
                    variant="danger"
                    fullWidth
                    aria-label={ut('portal.emergency.callNow', { phone: contact.phone })}
                    className="min-h-[54px] text-[15px]"
                  >
                    {ut('emergency.call')} · {contact.phone}
                  </Button>
                </div>
              </PaperCard>
            );
          })}
        </section>
      )}
    </PortalShell>
  );
}

export default Emergency;
