export interface SupportedLanguage {
  readonly code: string;
  readonly nativeLabel: string;
  readonly englishLabel: string;
  readonly speechLang: string;
  readonly fontFamilyClass: string;
}

/**
 * Single source of truth for supported languages in CampusGuide.
 * Adding a language requires adding an entry here plus its UI strings in src/i18n/locales/.
 */
export const SUPPORTED_LANGUAGES = [
  {
    code: 'en',
    nativeLabel: 'English',
    englishLabel: 'English',
    speechLang: 'en-IN',
    fontFamilyClass: 'font-lang-en',
  },
  {
    code: 'kn',
    nativeLabel: 'ಕನ್ನಡ',
    englishLabel: 'Kannada',
    speechLang: 'kn-IN',
    fontFamilyClass: 'font-lang-kn',
  },
  {
    code: 'hi',
    nativeLabel: 'हिन्दी',
    englishLabel: 'Hindi',
    speechLang: 'hi-IN',
    fontFamilyClass: 'font-lang-hi',
  },
  {
    code: 'ta',
    nativeLabel: 'தமிழ்',
    englishLabel: 'Tamil',
    speechLang: 'ta-IN',
    fontFamilyClass: 'font-lang-ta',
  },
  {
    code: 'te',
    nativeLabel: 'తెలుగు',
    englishLabel: 'Telugu',
    speechLang: 'te-IN',
    fontFamilyClass: 'font-lang-te',
  },
] as const satisfies readonly SupportedLanguage[];

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

export const SUPPORTED_LANGUAGE_CODES = SUPPORTED_LANGUAGES.map(
  (lang) => lang.code,
) as readonly LanguageCode[];

export function isSupportedLanguage(code: string): code is LanguageCode {
  return (SUPPORTED_LANGUAGE_CODES as readonly string[]).includes(code);
}

export function getLanguageMeta(code: string): SupportedLanguage {
  const found = SUPPORTED_LANGUAGES.find((lang) => lang.code === code);
  return found ?? SUPPORTED_LANGUAGES[0];
}
