import { APP_NAME } from '../../app/constants';
import { ArtefactDefs } from '../../components/artefacts';
import { PaperCard } from '../../components/PaperCard';
import { useDatasetLanguages, useLanguage } from '../../data/provider';
import type { LanguageCode } from '../../i18n/languages';
import { markLanguagePrompted } from './hooks/usePortalPrefs';
import { useUserT } from './hooks/useUserT';

export interface LanguageChooserProps {
  onSelectComplete?: (lang: LanguageCode) => void;
  /** Optional campus name shown subtly under the wordmark. */
  campusName?: string;
}

const ROMAN_CAPTIONS: Record<LanguageCode, string> = {
  en: 'English',
  kn: 'Kannada',
  hi: 'Hindi',
  ta: 'Tamil',
  te: 'Telugu',
};

/**
 * C1. Full-navy linen first-run language chooser with five stacked paper cards.
 */
export function LanguageChooser({ onSelectComplete, campusName }: LanguageChooserProps) {
  const languages = useDatasetLanguages();
  const { language, setLanguage } = useLanguage();
  const { ut } = useUserT();

  const handleChoose = (code: LanguageCode) => {
    setLanguage(code);
    markLanguagePrompted();
    onSelectComplete?.(code);
  };

  return (
    <div className="pi-portal-root" lang={language}>
      <ArtefactDefs />
      <div className="pi-column pi-navy-solid">
        <div className="pi-column-inner pi-column-inner--no-nav justify-between gap-6 py-8">
          <header className="space-y-2 pt-2">
            <p className="pi-wordmark">{APP_NAME}</p>
            {campusName ? (
              <p className="pi-date-line pi-en-upper-date">{campusName}</p>
            ) : null}
            <h1 className="pi-headline pi-en-lower pt-3">{ut('portal.chooseLanguage')}</h1>
            <p className="pi-mono text-[13px] leading-relaxed text-[var(--cream-muted)]">
              {ut('portal.chooseLanguageSub')}
            </p>
          </header>

          <div className="space-y-3 pb-4" role="list" aria-label={ut('app.languageLabel')}>
            {languages.map((item) => {
              const code = item.code as LanguageCode;
              const isSelected = code === language;
              return (
                <div key={code} role="listitem">
                  <button
                    type="button"
                    onClick={() => handleChoose(code)}
                    className="block w-full cursor-pointer border-none bg-transparent p-0 text-left focus-visible:rounded-[14px]"
                  >
                    <PaperCard className="transition-transform active:scale-[0.985]">
                      <div className="flex items-center justify-between gap-3 py-0.5">
                        <div className="min-w-0">
                          <p
                            lang={code}
                            className="pi-serif text-[23px] leading-snug text-[var(--ink)]"
                          >
                            {item.nativeLabel}
                          </p>
                          <p className="pi-mono pi-en-upper text-[11px] text-[var(--ink-muted)]">
                            {ROMAN_CAPTIONS[code] ?? item.englishLabel}
                          </p>
                        </div>
                        <span
                          aria-hidden="true"
                          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border pi-mono text-[12px] ${
                            isSelected
                              ? 'border-[var(--navy-700)] bg-[var(--navy-700)] text-[var(--paper-soft)]'
                              : 'border-[var(--paper-edge)] text-[var(--ink-muted)]'
                          }`}
                        >
                          →
                        </span>
                      </div>
                    </PaperCard>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default LanguageChooser;
