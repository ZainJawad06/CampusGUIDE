import { z } from 'zod';
import {
  SUPPORTED_LANGUAGE_CODES,
  isSupportedLanguage,
  type LanguageCode,
} from '../../i18n/languages';

export const LanguageCodeSchema = z.enum(
  SUPPORTED_LANGUAGE_CODES as unknown as [LanguageCode, ...LanguageCode[]],
);

export const IsoDateTimeSchema = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)) && /^\d{4}-\d{2}-\d{2}T/.test(value), {
    message: 'Expected valid ISO-8601 datetime string',
  });

export type L10n = { en: string } & Partial<Record<Exclude<LanguageCode, 'en'>, string>>;

const l10nShape: Record<string, z.ZodTypeAny> = {
  en: z.string().trim().min(1, 'English text ("en") is required'),
};
for (const code of SUPPORTED_LANGUAGE_CODES) {
  if (code !== 'en') {
    l10nShape[code] = z.string().optional();
  }
}

export const L10nSchema: z.ZodType<L10n> = z
  .object(l10nShape)
  .strict() as unknown as z.ZodType<L10n>;

export type TermMap = Partial<Record<LanguageCode | 'roman', string[]>>;

const termMapShape: Record<string, z.ZodTypeAny> = {
  roman: z.array(z.string().min(1)).optional(),
};
for (const code of SUPPORTED_LANGUAGE_CODES) {
  termMapShape[code] = z.array(z.string().min(1)).optional();
}

export const TermMapSchema: z.ZodType<TermMap> = z
  .object(termMapShape)
  .strict() as unknown as z.ZodType<TermMap>;

export function getText(l10n: L10n | undefined, lang: string): string {
  if (!l10n) return '';
  if (isSupportedLanguage(lang)) {
    const localized = l10n[lang];
    if (typeof localized === 'string' && localized.trim().length > 0) {
      return localized;
    }
  }
  return l10n.en;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isL10nObject(value: unknown): value is Record<string, unknown> {
  if (!isPlainRecord(value)) return false;
  if (typeof value.en !== 'string') return false;
  return Object.keys(value).every((key) => isSupportedLanguage(key));
}

export function missingLanguages(
  item: unknown,
  requiredLangs: readonly LanguageCode[],
): LanguageCode[] {
  const missing = new Set<LanguageCode>();

  const walk = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const entry of node) {
        walk(entry);
      }
      return;
    }

    if (!isPlainRecord(node)) return;

    if (isL10nObject(node)) {
      for (const lang of requiredLangs) {
        const val = node[lang];
        if (typeof val !== 'string' || val.trim().length === 0) {
          missing.add(lang);
        }
      }
      return;
    }

    for (const val of Object.values(node)) {
      walk(val);
    }
  };

  walk(item);

  return requiredLangs.filter((lang) => missing.has(lang));
}
