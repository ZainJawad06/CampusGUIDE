import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useActiveDataset } from '../../app/layout';

export function PrivacyPage() {
  const dataset = useActiveDataset();
  const { t } = useTranslation();

  return (
    <section aria-labelledby="privacy-title" className="space-y-4">
      <h1 id="privacy-title" className="text-2xl font-bold text-text">
        {t('app.privacyNote')}
      </h1>
      <div className="rounded-lg border border-border bg-surface p-4 text-sm text-text-muted">
        {t('app.privacyPlaceholder')}
      </div>
      <Link
        to={`/c/${dataset.config.id}`}
        className="inline-flex min-h-[44px] items-center text-sm font-medium text-primary hover:underline"
      >
        ← {t('location.backToHome')}
      </Link>
    </section>
  );
}
