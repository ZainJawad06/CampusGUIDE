import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import {
  SUPPORTED_LANGUAGE_CODES,
  getLanguageMeta,
  isSupportedLanguage,
  type LanguageCode,
} from './languages';
import en from './locales/en.json';
import kn from './locales/kn.json';
import hi from './locales/hi.json';
import ta from './locales/ta.json';
import te from './locales/te.json';

export const LANGUAGE_STORAGE_KEY = 'cg.lang';

export const resources = {
  en: { translation: en },
  kn: { translation: kn },
  hi: { translation: hi },
  ta: { translation: ta },
  te: { translation: te },
} as const;

export function getSavedLanguagePreference(): LanguageCode | null {
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved && isSupportedLanguage(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage errors in restricted environments.
  }
  return null;
}

export function saveLanguagePreference(lang: LanguageCode): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

export function resolveInitialLanguage(
  enabledLanguages: readonly LanguageCode[],
  datasetDefault: LanguageCode,
): LanguageCode {
  const saved = getSavedLanguagePreference();
  if (saved && enabledLanguages.includes(saved)) {
    return saved;
  }

  if (typeof navigator !== 'undefined') {
    const candidates = navigator.languages?.length
      ? navigator.languages
      : navigator.language
        ? [navigator.language]
        : [];
    for (const candidate of candidates) {
      const base = candidate.toLowerCase().split('-')[0];
      if (base && isSupportedLanguage(base) && enabledLanguages.includes(base)) {
        return base;
      }
    }
  }

  if (enabledLanguages.includes(datasetDefault)) {
    return datasetDefault;
  }

  return 'en';
}

const loadedFontLangs = new Set<LanguageCode>();

export function ensureLanguageFontsLoaded(lang: LanguageCode): void {
  if (typeof document === 'undefined' || loadedFontLangs.has(lang)) return;
  loadedFontLangs.add(lang);
  switch (lang) {
    case 'kn':
      void import('../styles/fonts-kn.css');
      break;
    case 'hi':
      void import('../styles/fonts-hi.css');
      break;
    case 'ta':
      void import('../styles/fonts-ta.css');
      break;
    case 'te':
      void import('../styles/fonts-te.css');
      break;
    default:
      break;
  }
}

export function applyDocumentLanguage(lang: LanguageCode): void {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  html.lang = lang;

  const allFontClasses = SUPPORTED_LANGUAGE_CODES.map(
    (code) => getLanguageMeta(code).fontFamilyClass,
  );
  html.classList.remove(...allFontClasses);
  html.classList.add(getLanguageMeta(lang).fontFamilyClass);
  ensureLanguageFontsLoaded(lang);
}

export function initI18n(): typeof i18n {
  if (!i18n.isInitialized) {
    void i18n.use(initReactI18next).init({
      resources,
      lng: getSavedLanguagePreference() ?? 'en',
      fallbackLng: 'en',
      supportedLngs: [...SUPPORTED_LANGUAGE_CODES],
      interpolation: {
        escapeValue: false,
      },
    });
  }
  return i18n;
}

initI18n();

export default i18n;
