import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { BrassClose } from '../../components/artefacts';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { TicketDivider } from '../../components/TicketDivider';
import type { FeedbackType } from '../../data/types';
import { useUserT } from './hooks/useUserT';
import { enqueueFeedback } from './services/outbox';

const FEEDBACK_TYPES: readonly FeedbackType[] = [
  'wrong_building',
  'wrong_route',
  'wrong_timing',
  'wrong_translation',
  'other',
];

export interface FeedbackSheetProps {
  open: boolean;
  onClose: () => void;
  datasetId: string;
  locationId?: string;
  /** Optional pre-filled message (e.g. from zero-result search). */
  initialMessage?: string;
  defaultType?: FeedbackType;
}

/**
 * Cream paper bottom sheet for anonymous visitor feedback reports.
 * Sanitizes personal identifiers and sends to the local outbox (Prompt 5 wires to dataService).
 */
export function FeedbackSheet(props: FeedbackSheetProps) {
  if (!props.open) return null;
  const sheet = <FeedbackSheetInner {...props} />;
  if (typeof document !== 'undefined' && document.body) {
    return createPortal(sheet, document.body);
  }
  return sheet;
}

function FeedbackSheetInner({
  onClose,
  datasetId,
  locationId,
  initialMessage = '',
  defaultType = 'other',
}: FeedbackSheetProps) {
  const { ut, language } = useUserT();
  const [type, setType] = useState<FeedbackType>(defaultType);
  const [message, setMessage] = useState<string>(initialMessage);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (!trimmed) {
      setError(ut('portal.feedback.emptyError'));
      return;
    }

    const queued = enqueueFeedback({
      datasetId,
      type,
      locationId,
      lang: language,
      message: trimmed,
    });

    if (!queued) {
      setError(ut('portal.feedback.emptyError'));
      return;
    }

    setError(null);
    setSubmitted(true);
  };

  return (
    <div
      className="pi-sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-sheet-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pi-sheet pi-paper-grain pi-paper-surface" lang={language}>
        <div className="relative z-[2] space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="feedback-sheet-title" className="pi-card-title">
                {submitted ? ut('portal.feedback.thanksTitle') : ut('portal.feedback.title')}
              </h2>
              <p className="pi-mono mt-0.5 text-[12px] text-[var(--ink-muted)]">
                {submitted ? ut('portal.feedback.thanksBody') : ut('portal.feedback.subtitle')}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={ut('portal.close')}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-transparent hover:bg-black/5"
            >
              <BrassClose size={22} />
            </button>
          </div>

          <TicketDivider />

          {submitted ? (
            <div className="pt-2">
              <Button fullWidth onClick={onClose}>
                {ut('portal.feedback.done')}
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <fieldset className="space-y-2 border-none p-0">
                <legend className="pi-mono text-[12px] font-bold text-[var(--ink)]">
                  {ut('portal.feedback.typeLabel')}
                </legend>
                <div className="flex flex-wrap gap-2">
                  {FEEDBACK_TYPES.map((ft) => (
                    <Chip
                      key={ft}
                      active={type === ft}
                      lang={language}
                      onClick={() => setType(ft)}
                    >
                      {ut(`portal.feedback.types.${ft}`)}
                    </Chip>
                  ))}
                </div>
              </fieldset>

              <div className="space-y-1.5">
                <label
                  htmlFor="cg-feedback-message"
                  className="pi-mono block text-[12px] font-bold text-[var(--ink)]"
                >
                  {ut('portal.feedback.messageLabel')}
                </label>
                <textarea
                  id="cg-feedback-message"
                  rows={3}
                  maxLength={300}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={ut('portal.feedback.messagePlaceholder')}
                  className="w-full rounded-[10px] border border-[var(--paper-edge)] bg-[var(--paper-soft)] p-3 pi-mono text-[14px] text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
                />
                {error ? (
                  <p role="alert" className="pi-mono text-[12px] text-[var(--terracotta-ink)]">
                    {error}
                  </p>
                ) : null}
              </div>

              <div className="flex gap-2 pt-1">
                <Button variant="secondary" onClick={onClose} className="flex-1">
                  {ut('portal.feedback.cancel')}
                </Button>
                <Button type="submit" variant="primary" className="flex-[1.4]">
                  {ut('portal.feedback.submit')}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default FeedbackSheet;
