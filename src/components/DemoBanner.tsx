import { useTranslation } from 'react-i18next';

export function DemoBanner() {
  const { t } = useTranslation();

  return (
    <div
      role="status"
      aria-live="polite"
      className="w-full bg-[var(--stage-bg)] px-4 pt-3 text-center md:px-6 lg:px-10"
    >
      <div className="mx-auto max-w-[1340px] rounded-full border border-[var(--paper-edge)] bg-[var(--paper)] px-4 py-1.5 text-[12px] font-medium leading-snug text-[var(--terracotta-ink)] shadow-xs">
        {t('app.demoBanner')}
      </div>
    </div>
  );
}
