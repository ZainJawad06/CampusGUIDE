import { useTranslation } from 'react-i18next';

export function EmergencyPage() {
  const { t } = useTranslation();

  return (
    <section aria-labelledby="emergency-title" className="space-y-4">
      <h1 id="emergency-title" className="text-2xl font-bold text-emergency">
        {t('emergency.title')}
      </h1>
      <p className="text-sm text-text-muted">{t('emergency.subtitle')}</p>
      <div className="rounded-lg border border-emergency/30 bg-surface p-4 text-sm text-text-muted">
        {t('emergency.placeholder')}
      </div>
    </section>
  );
}
