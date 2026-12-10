import { useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { BrassClose } from '../../components/artefacts';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { TicketDivider } from '../../components/TicketDivider';
import { useDataService } from '../../data/provider';
import { sanitizeFeedbackMessage } from '../../data/sanitize';
import { getText } from '../../data/schemas';
import type { FeedbackType, Location } from '../../data/types';
import { useDialogFocusTrap } from '../../lib/a11y/useDialogFocusTrap';
import { useUserT } from './hooks/useUserT';

const FEEDBACK_TYPES: readonly FeedbackType[] = [
  'wrong_building',
  'wrong_route',
  'wrong_timing',
  'wrong_translation',
  'other',
];

export const FEEDBACK_THROTTLE_MS = 30_000;
const THROTTLE_STORAGE_KEY = 'cg.feedback.lastAt';
let memoryLastFeedbackAt = 0;

function readLastFeedbackAt(): number {
  try {
    const raw = window.localStorage.getItem(THROTTLE_STORAGE_KEY);
    if (raw) {
      const num = Number(raw);
      if (Number.isFinite(num)) return num;
    }
    return 0;
  } catch {
    return memoryLastFeedbackAt;
  }
}

function writeLastFeedbackAt(ts: number): void {
  memoryLastFeedbackAt = ts;
  try {
    window.localStorage.setItem(THROTTLE_STORAGE_KEY, String(ts));
  } catch {
    // Ignore storage errors in private browsing mode
  }
}

export interface FeedbackSheetProps {
  open: boolean;
  onClose: () => void;
  datasetId: string;
  locationId?: string;
  /** Optional list of campus places so visitors can optionally attach a place when opened from Search or More. */
  locations?: readonly Location[];
  /** Optional pre-filled message (e.g. from zero-result search). */
  initialMessage?: string;
  defaultType?: FeedbackType;
}

/**
 * Cream paper bottom sheet for anonymous visitor feedback reports.
 * Sanitizes personal identifiers, enforces a 30s client throttle + honeypot, and submits via DataService.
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
  locations,
  initialMessage = '',
  defaultType = 'other',
}: FeedbackSheetProps) {
  const dataService = useDataService();
  const { ut, language } = useUserT();
  const [type, setType] = useState<FeedbackType>(defaultType);
  const [selectedLocationId, setSelectedLocationId] = useState<string>(locationId ?? '');
  const [message, setMessage] = useState<string>(initialMessage.slice(0, 300));
  const [honeypot, setHoneypot] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const locationOptions = useMemo(
    () =>
      (locations ?? [])
        .filter((loc) => !loc.deleted)
        .map((loc) => ({ id: loc.id, label: getText(loc.name, language) }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [locations, language],
  );

  const sheetRef = useRef<HTMLDivElement | null>(null);
  useDialogFocusTrap(true, sheetRef, onClose);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    // Honeypot check: silent success for bots without writing to Firestore
    if (honeypot.trim().length > 0) {
      setError(null);
      setSubmitted(true);
      return;
    }

    const trimmed = message.trim();
    if (!trimmed) {
      setError(ut('portal.feedback.emptyError'));
      return;
    }

    const safeMessage = sanitizeFeedbackMessage(trimmed);
    if (!safeMessage) {
      setError(ut('portal.feedback.emptyError'));
      return;
    }

    const now = Date.now();
    const lastAt = readLastFeedbackAt();
    if (lastAt > 0 && now - lastAt < FEEDBACK_THROTTLE_MS) {
      setError(ut('portal.feedback.throttleError'));
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const targetLocationId = locationId ?? (selectedLocationId.trim() || undefined);
      await dataService.submitFeedback(datasetId, {
        type,
        locationId: targetLocationId,
        lang: language,
        message: safeMessage,
        status: 'new',
        createdAt: new Date().toISOString(),
      });
      writeLastFeedbackAt(Date.now());
      setSubmitted(true);
    } catch {
      setError(ut('portal.feedback.submitError'));
    } finally {
      setSubmitting(false);
    }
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
      <div
        ref={sheetRef}
        tabIndex={-1}
        className="pi-sheet pi-paper-grain pi-paper-surface"
        lang={language}
      >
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
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
              {/* Honeypot anti-spam field hidden from real users and assistive tech */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="cg-feedback-website">Website</label>
                <input
                  id="cg-feedback-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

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

              {!locationId && locationOptions.length > 0 ? (
                <div className="space-y-1.5">
                  <label
                    htmlFor="cg-feedback-location"
                    className="pi-mono block text-[12px] font-bold text-[var(--ink)]"
                  >
                    {ut('portal.feedback.locationLabel')}
                  </label>
                  <select
                    id="cg-feedback-location"
                    value={selectedLocationId}
                    onChange={(e) => setSelectedLocationId(e.target.value)}
                    className="min-h-[44px] w-full rounded-[10px] border border-[var(--paper-edge)] bg-[var(--paper-soft)] px-3 py-2 pi-mono text-[13px] text-[var(--ink)]"
                  >
                    <option value="">{ut('portal.feedback.locationOptional')}</option>
                    {locationOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="cg-feedback-message"
                    className="pi-mono block text-[12px] font-bold text-[var(--ink)]"
                  >
                    {ut('portal.feedback.messageLabel')}
                  </label>
                  <span className="pi-mono text-[11px] text-[var(--ink-muted)]">
                    {message.length}/300
                  </span>
                </div>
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
                <p className="pi-mono text-[11px] text-[var(--ink-muted)]">
                  {ut('portal.feedback.noPersonalInfo')}
                </p>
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
                <Button
                  type="submit"
                  variant="primary"
                  disabled={submitting}
                  className="flex-[1.4]"
                >
                  {submitting ? ut('portal.feedback.submitting') : ut('portal.feedback.submit')}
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
