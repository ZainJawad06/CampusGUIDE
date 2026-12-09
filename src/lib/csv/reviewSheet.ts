import Papa from 'papaparse';
import type { Location } from '../../data/types';
import type { LanguageCode } from '../../i18n/languages';
import { UTF8_BOM } from './parse';

/**
 * Generates a compact per-language review CSV (Stretch 12.3) containing English source text,
 * current target-language translation, and blank reviewer columns for native-speaker review.
 */
export function buildLanguageReviewCsv(
  locations: readonly Location[],
  targetLang: Exclude<LanguageCode, 'en'>,
): string {
  const columns = [
    'locationId',
    'category',
    'field',
    'english',
    `current_${targetLang}`,
    `suggested_${targetLang}`,
    'reviewer_name',
    'notes',
  ];

  const rows: string[][] = [];
  for (const loc of locations) {
    if (loc.deleted) continue;
    rows.push([
      loc.id,
      loc.category,
      'name',
      loc.name.en,
      loc.name[targetLang] ?? '',
      '',
      loc.reviewedBy?.[targetLang] ?? '',
      '',
    ]);
    rows.push([
      loc.id,
      loc.category,
      'whereText',
      loc.whereText.en,
      loc.whereText[targetLang] ?? '',
      '',
      loc.reviewedBy?.[targetLang] ?? '',
      '',
    ]);
    if (loc.description?.en) {
      rows.push([
        loc.id,
        loc.category,
        'description',
        loc.description.en,
        loc.description[targetLang] ?? '',
        '',
        loc.reviewedBy?.[targetLang] ?? '',
        '',
      ]);
    }
  }

  const body = Papa.unparse(
    { fields: columns, data: rows },
    { quotes: false, quoteChar: '"', escapeChar: '"', delimiter: ',', newline: '\r\n' },
  );
  return `${UTF8_BOM}${body}\r\n`;
}
