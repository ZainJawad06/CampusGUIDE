import { useTranslation } from 'react-i18next';

export function SearchPage() {
  const { t } = useTranslation();

  return (
    <section aria-labelledby="search-title" className="space-y-4">
      <h1 id="search-title" className="text-2xl font-bold text-text">
        {t('search.title')}
      </h1>
      <p className="text-sm text-text-muted">{t('search.subtitle')}</p>

      <input
        type="search"
        disabled
        placeholder={t('search.inputPlaceholder')}
        aria-label={t('search.title')}
        className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text-muted"
      />

      <p className="rounded-lg border border-border bg-surface p-4 text-sm text-text-muted">
        {t('search.placeholder')}
      </p>
    </section>
  );
}
