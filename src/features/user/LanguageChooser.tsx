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
 * First-run language chooser — responsive warm editorial frame
 * (2-column grid on tablet/laptop, stacked cards on mobile).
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
      <div className="pi-column pi-navy-solid mx-auto justify-center">
        <div className="pi-column-inner pi-column-inner--no-nav justify-center gap-8 py-8">
          <header className="space-y-2 text-center md:text-left">
            <p className="text-[14px] font-bold tracking-tight text-[var(--espresso)]">{APP_NAME}</p>
            {campusName ? (
              <p className="text-[13px] font-semibold text-[var(--terracotta-ink)]">{campusName}</p>
            ) : null}
            <h1 className="pi-headline pi-en-lower pt-1">{ut('portal.chooseLanguage')}</h1>
            <p className="text-[14px] leading-relaxed text-[var(--ink-muted)]">
              {ut('portal.chooseLanguageSub')}
            </p>
          </header>

          <div
            className="grid grid-cols-1 gap-3.5 sm:grid-cols-2"
            role="list"
            aria-label={ut('app.languageLabel')}
          >
            {languages.map((item) => {
              const code = item.code as LanguageCode;
              const isSelected = code === language;
              return (
                <div key={code} role="listitem">
                  <button
                    type="button"
                    onClick={() => handleChoose(code)}
                    className="block w-full cursor-pointer border-none bg-transparent p-0 text-left focus-visible:rounded-[20px]"
                  >
                    <PaperCard
                      className={`transition-all hover:border-[var(--espresso)] active:scale-[0.985] ${
                        isSelected ? 'border-2 border-[var(--espresso)]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 py-0.5">
                        <div className="min-w-0">
                          <p
                            lang={code}
                            className="pi-serif text-[23px] leading-snug text-[var(--ink)]"
                          >
                            {item.nativeLabel}
                          </p>
                          <p className="text-[12px] font-medium text-[var(--ink-muted)]">
                            {ROMAN_CAPTIONS[code] ?? item.englishLabel}
                          </p>
                        </div>
                        <span
                          aria-hidden="true"
                          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[13px] font-bold ${
                            isSelected
                              ? 'border-[var(--espresso)] bg-[var(--espresso)] text-[var(--espresso-text)]'
                              : 'border-[var(--paper-edge)] bg-[var(--paper-soft)] text-[var(--ink-muted)]'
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
