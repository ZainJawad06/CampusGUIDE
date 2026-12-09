import { SUPPORTED_LANGUAGE_CODES, type LanguageCode } from '../../i18n/languages';

export const CSV_FILE_TYPES = [
  'locations',
  'journeys',
  'journey_steps',
  'situations',
  'ambiguity',
  'ambiguity_options',
  'notices',
  'emergency',
  'overrides',
] as const;

export type CsvFileType = (typeof CSV_FILE_TYPES)[number];

export interface CsvFileSpec {
  readonly fileType: CsvFileType;
  readonly filename: `${CsvFileType}.csv`;
  readonly templateFilename: `${CsvFileType}.template.csv`;
  readonly columns: readonly string[];
  /** Structural + English columns that must always exist in the CSV header. */
  readonly requiredBaseColumns: readonly string[];
  /** Per-language required/conditional column prefixes (for enabled dataset languages). */
  readonly localizedRequiredPrefixes?: readonly string[];
}

const LANG_COLS = (prefix: string): string[] =>
  SUPPORTED_LANGUAGE_CODES.map((lang) => `${prefix}_${lang}`);

const NON_EN_LANG_COLS = (prefix: string): string[] =>
  SUPPORTED_LANGUAGE_CODES.filter((lang) => lang !== 'en').map((lang) => `${prefix}_${lang}`);

export const CSV_FILE_SPECS: Record<CsvFileType, CsvFileSpec> = {
  locations: {
    fileType: 'locations',
    filename: 'locations.csv',
    templateFilename: 'locations.template.csv',
    columns: [
      'id',
      'category',
      'deleted',
      ...LANG_COLS('name'),
      ...LANG_COLS('altNames'),
      'altNames_roman',
      ...LANG_COLS('description'),
      ...LANG_COLS('whereText'),
      'tags',
      'open24x7',
      'timings_mon',
      'timings_tue',
      'timings_wed',
      'timings_thu',
      'timings_fri',
      'timings_sat',
      'timings_sun',
      ...LANG_COLS('contacts_label'),
      'contacts_phone',
      ...LANG_COLS('documents'),
      'nearbyIds',
      ...NON_EN_LANG_COLS('reviewedBy'),
    ],
    requiredBaseColumns: ['id', 'category', 'deleted', 'name_en', 'whereText_en', 'open24x7'],
    localizedRequiredPrefixes: ['name', 'whereText'],
  },
  journeys: {
    fileType: 'journeys',
    filename: 'journeys.csv',
    templateFilename: 'journeys.template.csv',
    columns: ['id', 'role', ...LANG_COLS('title')],
    requiredBaseColumns: ['id', 'role', 'title_en'],
    localizedRequiredPrefixes: ['title'],
  },
  journey_steps: {
    fileType: 'journey_steps',
    filename: 'journey_steps.csv',
    templateFilename: 'journey_steps.template.csv',
    columns: ['journeyId', 'order', 'locationId', ...LANG_COLS('note')],
    requiredBaseColumns: ['journeyId', 'order', 'locationId'],
  },
  situations: {
    fileType: 'situations',
    filename: 'situations.csv',
    templateFilename: 'situations.template.csv',
    columns: [
      'id',
      'isEmergency',
      ...LANG_COLS('phrases'),
      'phrases_roman',
      'tags',
      'locationIds',
    ],
    requiredBaseColumns: ['id', 'isEmergency', 'phrases_en', 'locationIds'],
  },
  ambiguity: {
    fileType: 'ambiguity',
    filename: 'ambiguity.csv',
    templateFilename: 'ambiguity.template.csv',
    columns: ['id', ...LANG_COLS('terms'), 'terms_roman'],
    requiredBaseColumns: ['id', 'terms_en'],
  },
  ambiguity_options: {
    fileType: 'ambiguity_options',
    filename: 'ambiguity_options.csv',
    templateFilename: 'ambiguity_options.template.csv',
    columns: ['ambiguityId', 'order', 'locationId', ...LANG_COLS('difference')],
    requiredBaseColumns: ['ambiguityId', 'order', 'locationId', 'difference_en'],
    localizedRequiredPrefixes: ['difference'],
  },
  notices: {
    fileType: 'notices',
    filename: 'notices.csv',
    templateFilename: 'notices.template.csv',
    columns: ['id', ...LANG_COLS('text'), 'startAt', 'endAt', 'severity', 'locationId'],
    requiredBaseColumns: ['id', 'text_en', 'startAt', 'endAt', 'severity'],
    localizedRequiredPrefixes: ['text'],
  },
  emergency: {
    fileType: 'emergency',
    filename: 'emergency.csv',
    templateFilename: 'emergency.template.csv',
    columns: ['id', ...LANG_COLS('label'), 'phone', 'order', 'icon'],
    requiredBaseColumns: ['id', 'label_en', 'phone', 'order', 'icon'],
    localizedRequiredPrefixes: ['label'],
  },
  overrides: {
    fileType: 'overrides',
    filename: 'overrides.csv',
    templateFilename: 'overrides.template.csv',
    columns: ['id', 'date', 'scope', 'type', 'hours', ...LANG_COLS('reason')],
    requiredBaseColumns: ['id', 'date', 'scope', 'type', 'reason_en'],
    localizedRequiredPrefixes: ['reason'],
  },
};

export const CSV_FILENAME_TO_TYPE: Record<string, CsvFileType> = Object.fromEntries(
  CSV_FILE_TYPES.map((ft) => [CSV_FILE_SPECS[ft].filename, ft]),
);

/** Extract `<lang>` suffix if column ends with `_<lang>` for a supported language. */
export function extractColumnLanguage(column: string): LanguageCode | null {
  for (const lang of SUPPORTED_LANGUAGE_CODES) {
    if (column.endsWith(`_${lang}`)) {
      return lang;
    }
  }
  return null;
}

/**
 * Auto-detects the CSV file type from header columns (falling back to filename if needed).
 */
export function detectCsvFileType(headers: readonly string[], filename?: string): CsvFileType | null {
  const headerSet = new Set(headers.map((h) => h.trim()).filter(Boolean));
  let bestType: CsvFileType | null = null;
  let bestScore = -1;

  for (const fileType of CSV_FILE_TYPES) {
    const spec = CSV_FILE_SPECS[fileType];
    const hasAllRequired = spec.requiredBaseColumns.every((col) => headerSet.has(col));
    if (!hasAllRequired) continue;

    const specSet = new Set(spec.columns);
    let matches = 0;
    for (const h of headerSet) {
      if (specSet.has(h)) matches += 1;
    }
    if (matches > bestScore) {
      bestScore = matches;
      bestType = fileType;
    }
  }

  if (bestType) return bestType;

  if (filename) {
    const base = filename.split(/[/\\]/).pop()?.toLowerCase() ?? '';
    const templateStripped = base.replace('.template.csv', '.csv');
    return CSV_FILENAME_TO_TYPE[templateStripped] ?? null;
  }

  return null;
}
