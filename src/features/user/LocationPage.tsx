import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { useActiveDataset } from '../../app/layout';
import { NotFoundView } from '../../components/NotFoundView';
import { useLanguage } from '../../data/provider';
import { getText } from '../../data/schemas';

export function LocationPage() {
  const { locationId = '' } = useParams<{ locationId: string }>();
  const dataset = useActiveDataset();
  const { language } = useLanguage();
  const { t } = useTranslation();

  const normalizedId = locationId.toUpperCase();
  const location = dataset.locations.find((loc) => !loc.deleted && loc.id === normalizedId);

  if (!location) {
    return (
      <NotFoundView
        title={t('errors.locationNotFoundTitle')}
        message={t('errors.locationNotFoundBody', { locationId: normalizedId })}
        homeTo={`/c/${dataset.config.id}`}
        homeLabel={t('errors.goHome')}
      />
    );
  }

  return (
    <article aria-labelledby="location-name" className="space-y-6">
      <Link
        to={`/c/${dataset.config.id}`}
        className="inline-flex min-h-[44px] items-center text-sm font-medium text-primary hover:underline"
      >
        ← {t('location.backToHome')}
      </Link>

      <div className="rounded-lg border border-border bg-surface p-6 shadow-xs">
        <span className="inline-block rounded bg-surface-muted px-2.5 py-1 text-xs font-semibold text-text-muted">
          {t('location.categoryLabel')}: {t(`location.categories.${location.category}`)}
        </span>

        <h1 id="location-name" className="mt-2 text-2xl font-bold text-text">
          {getText(location.name, language)}
        </h1>

        <div className="mt-4 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-text-muted">{t('location.whereLabel')}</h2>
            <p className="mt-1 text-base text-text">{getText(location.whereText, language)}</p>
          </div>

          {location.description && (
            <div>
              <h2 className="text-sm font-semibold text-text-muted">
                {t('location.descriptionLabel')}
              </h2>
              <p className="mt-1 text-sm text-text">{getText(location.description, language)}</p>
            </div>
          )}

          <div>
            <h2 className="text-sm font-semibold text-text-muted">{t('location.timingsLabel')}</h2>
            <p className="mt-1 text-sm text-text-muted">
              {location.open24x7 ? t('location.open24x7') : t('location.timingsPlaceholder')}
            </p>
          </div>
        </div>
      </div>
    </article>
  );
}
