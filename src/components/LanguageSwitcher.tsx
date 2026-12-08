import { useTranslation } from 'react-i18next';
import { useDatasetLanguages, useLanguage } from '../data/provider';
import type { LanguageCode } from '../i18n/languages';

export function LanguageSwitcher() {
  const { t } = useTranslation();
  const { language, setLanguage } = useLanguage();
  const languages = useDatasetLanguages();

  return (
    <div className="flex items-center gap-2">
      <label htmlFor="cg-language-select" className="text-sm font-medium text-text-muted">
        {t('app.languageLabel')}
      </label>
      <select
        id="cg-language-select"
        aria-label={t('app.switchLanguage')}
        value={language}
        onChange={(e) => setLanguage(e.target.value as LanguageCode)}
        className="min-h-[44px] rounded-md border border-border bg-surface px-3 py-2 text-sm font-medium text-text"
      >
        {languages.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.nativeLabel} ({lang.englishLabel})
          </option>
        ))}
      </select>
    </div>
  );
}
