import type { L10n } from '../../../../data/types';
import type { LanguageCode } from '../../../../i18n/languages';
import type { CollectedDrafts } from '../../../../lib/publish/types';

export interface MissingTranslationSummary {
  totalMissingFields: number;
  byLang: Record<LanguageCode, number>;
}

const EMPTY_COUNTS = (): Record<LanguageCode, number> => ({
  en: 0,
  kn: 0,
  hi: 0,
  ta: 0,
  te: 0,
});

function countMissingInL10n(
  l10n: Partial<L10n> | undefined,
  languages: readonly LanguageCode[],
  byLang: Record<LanguageCode, number>,
): number {
  let missing = 0;
  for (const lang of languages) {
    const val = l10n?.[lang];
    if (typeof val !== 'string' || val.trim().length === 0) {
      byLang[lang] += 1;
      missing += 1;
    }
  }
  return missing;
}

/**
 * Counts missing L10n fields on a single item across an explicit list of L10n objects.
 */
export function countMissingL10nFields(
  fields: ReadonlyArray<Partial<L10n> | undefined>,
  languages: readonly LanguageCode[],
): MissingTranslationSummary {
  const byLang = EMPTY_COUNTS();
  let totalMissingFields = 0;
  for (const field of fields) {
    totalMissingFields += countMissingInL10n(field, languages, byLang);
  }
  return { totalMissingFields, byLang };
}

/**
 * Summarises items with missing translations across all active draft collections for the Publish dialog.
 */
export function summariseMissingTranslations(
  collected: CollectedDrafts,
  languages: readonly LanguageCode[],
): {
  itemsWithMissingCount: number;
  byLang: Record<LanguageCode, number>;
} {
  const byLang = EMPTY_COUNTS();
  let itemsWithMissingCount = 0;

  const inspectItem = (fields: ReadonlyArray<Partial<L10n> | undefined>) => {
    const res = countMissingL10nFields(fields, languages);
    if (res.totalMissingFields > 0) {
      itemsWithMissingCount += 1;
      for (const lang of languages) {
        byLang[lang] += res.byLang[lang];
      }
    }
  };

  for (const loc of collected.active.locations) {
    const fields: Array<Partial<L10n> | undefined> = [
      loc.name,
      loc.whereText,
      ...loc.contacts.map((c) => c.label),
      ...loc.documents.map((d) => d.label),
    ];
    if (
      loc.description &&
      Object.values(loc.description).some((v) => typeof v === 'string' && v.trim())
    ) {
      fields.push(loc.description);
    }
    inspectItem(fields);
  }

  for (const j of collected.active.journeys) {
    inspectItem([j.title, ...j.steps.map((s) => s.note).filter(Boolean)]);
  }

  for (const a of collected.active.ambiguity) {
    inspectItem(a.options.map((o) => o.difference));
  }

  for (const n of collected.active.notices) {
    inspectItem([n.text]);
  }

  for (const e of collected.active.emergency) {
    inspectItem([e.label]);
  }

  for (const o of collected.active.overrides) {
    inspectItem([o.reason]);
  }

  return { itemsWithMissingCount, byLang };
}
