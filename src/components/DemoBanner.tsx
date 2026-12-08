import { useTranslation } from 'react-i18next';

export function DemoBanner() {
  const { t } = useTranslation();

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-warning/30 bg-amber-50 px-4 py-2 text-center text-sm font-medium text-warning"
    >
      {t('app.demoBanner')}
    </div>
  );
}
