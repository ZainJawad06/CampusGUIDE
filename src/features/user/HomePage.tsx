import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useActiveDataset } from '../../app/layout';
import { useLanguage } from '../../data/provider';
import { getText } from '../../data/schemas';

export function HomePage() {
  const dataset = useActiveDataset();
  const { language } = useLanguage();
  const { t } = useTranslation();

  const visibleLocations = dataset.locations.filter((loc) => !loc.deleted);

  return (
    <section aria-labelledby="home-title" className="space-y-4">
      <div>
        <h1 id="home-title" className="text-2xl font-bold text-text">
          {t('home.title')}
        </h1>
        <p className="mt-1 text-sm text-text-muted">{t('home.subtitle')}</p>
      </div>

      {visibleLocations.length === 0 ? (
        <p className="rounded-lg border border-border bg-surface p-4 text-sm text-text-muted">
          {t('home.noLocations')}
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {visibleLocations.map((loc) => (
            <li key={loc.id}>
              <Link
                to={`/c/${dataset.config.id}/l/${loc.id}`}
                className="flex min-h-[44px] flex-col justify-between rounded-lg border border-border bg-surface p-4 transition-colors hover:border-primary"
              >
                <div>
                  <span className="inline-block rounded bg-surface-muted px-2 py-0.5 text-xs font-medium text-text-muted">
                    {t(`location.categories.${loc.category}`)}
                  </span>
                  <h2 className="mt-2 text-lg font-semibold text-text">
                    {getText(loc.name, language)}
                  </h2>
                  <p className="mt-1 text-sm text-text-muted">{getText(loc.whereText, language)}</p>
                </div>
                <span className="mt-3 text-sm font-medium text-primary">
                  {t('home.viewDetails')}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
