import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { useActiveDataset } from '../../app/layout';
import { USER_ROLES } from '../../data/schemas';

export function ChecklistPage() {
  const { role } = useParams<{ role?: string }>();
  const dataset = useActiveDataset();
  const { t } = useTranslation();

  return (
    <section aria-labelledby="checklist-title" className="space-y-4">
      <h1 id="checklist-title" className="text-2xl font-bold text-text">
        {t('checklist.title')}
      </h1>
      <p className="text-sm text-text-muted">{t('checklist.subtitle')}</p>

      <div className="flex flex-wrap gap-2">
        {USER_ROLES.map((r) => (
          <Link
            key={r}
            to={`/c/${dataset.config.id}/checklist/${r}`}
            className={`inline-flex min-h-[44px] items-center rounded-md border px-4 py-2 text-sm font-medium ${
              role === r
                ? 'border-primary bg-primary text-white'
                : 'border-border bg-surface text-text hover:bg-surface-muted'
            }`}
          >
            {t(`checklist.roles.${r}`)}
          </Link>
        ))}
      </div>

      <div className="rounded-lg border border-border bg-surface p-4 text-sm text-text-muted">
        {role ? (
          <p>
            {t(`checklist.roles.${role}`, { defaultValue: role })}: {t('checklist.placeholder')}
          </p>
        ) : (
          <p>{t('checklist.placeholder')}</p>
        )}
      </div>
    </section>
  );
}
