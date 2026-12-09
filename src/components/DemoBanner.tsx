import { useTranslation } from 'react-i18next';

export function DemoBanner() {
  const { t } = useTranslation();

  return (
    <div
      role="status"
      aria-live="polite"
      className="w-full bg-[var(--navy-900)] px-3 pt-2 text-center"
    >
      <div className="mx-auto max-w-[430px] rounded-md border border-[var(--paper-edge)]/40 bg-[var(--paper-soft)] px-3 py-1.5 pi-mono text-[11px] leading-snug text-[var(--terracotta-ink)] shadow-xs">
        {t('app.demoBanner')}
      </div>
    </div>
  );
}
