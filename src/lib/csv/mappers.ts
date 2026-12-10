import {
  AmbiguityGroupSchema,
  type AmbiguityGroup,
  EmergencyContactSchema,
  type EmergencyContact,
  JourneySchema,
  type Journey,
  LocationCategorySchema,
  LocationIdSchema,
  LocationSchema,
  type Location,
  NoticeSchema,
  NoticeSeveritySchema,
  type Notice,
  OverrideSchema,
  type Override,
  SituationSchema,
  type Situation,
  USER_ROLES,
  LOCATION_CATEGORIES,
} from '../../data/schemas';
import type { L10n, TermMap, TimePair } from '../../data/types';
import {
  SUPPORTED_LANGUAGE_CODES,
  SUPPORTED_LANGUAGES,
  type LanguageCode,
} from '../../i18n/languages';
import { CSV_FILE_SPECS, extractColumnLanguage, type CsvFileType } from './columns';
import { parseCsvText, type ParsedCsvData } from './parse';
import { serializeCsvRows, type SerializedCsvMap } from './serialize';
import { formatTimingCell, parseTimingCell } from './timingGrammar';

export interface CsvIssue {
  fileType: CsvFileType;
  /** 1-based CSV row number (undefined for file-level errors). */
  rowNumber?: number;
  column?: string;
  severity: 'error' | 'warning';
  message: string;
}

export interface CsvMappedFileResult<T> {
  fileType: CsvFileType;
  items: T[];
  rowNumbers: Map<string, number>;
  /** Row keys parsed per raw CSV row, preserving input order (including invalid rows). */
  parsedRows: Array<{
    rowNumber: number;
    key: string;
    item: T | null;
    errors: CsvIssue[];
    warnings: CsvIssue[];
  }>;
  fileErrors: string[];
  issues: CsvIssue[];
}

export interface CsvImportOptions {
  enabledLanguages?: readonly LanguageCode[];
  timeZone?: string;
  /** Default ISO timestamp assigned to `Location.updatedAt` when importing from CSV. */
  defaultUpdatedAt?: string;
}

export interface DatasetJsonInput {
  locations: readonly Location[];
  journeys: readonly Journey[];
  situations: readonly Situation[];
  ambiguity: readonly AmbiguityGroup[];
  notices: readonly Notice[];
  emergency: readonly EmergencyContact[];
  overrides: readonly Override[];
}

export interface CsvDatasetParseResult {
  data: {
    locations: Location[];
    journeys: Journey[];
    situations: Situation[];
    ambiguity: AmbiguityGroup[];
    notices: Notice[];
    emergency: EmergencyContact[];
    overrides: Override[];
  };
  /** Keyed by fileType -> per-row diagnostics & blocking status. */
  files: Partial<Record<CsvFileType, CsvMappedFileResult<unknown>>>;
  errors: CsvIssue[];
  warnings: CsvIssue[];
  /** Human-readable translation/hygiene summary counts (e.g. "12 locations have no Tamil name"). */
  summaryWarnings: string[];
}

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
const DATE_YYYY_MM_DD_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME_LOCAL_REGEX = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/;
const SCIENTIFIC_NUMBER_REGEX = /^\d+(?:\.\d+)?[eE][+-]?\d+$/;

const LANG_ENGLISH_NAME: Record<LanguageCode, string> = Object.fromEntries(
  SUPPORTED_LANGUAGES.map((l) => [l.code, l.englishLabel]),
) as Record<LanguageCode, string>;

function pushIssue(
  issues: CsvIssue[],
  fileType: CsvFileType,
  severity: 'error' | 'warning',
  message: string,
  rowNumber?: number,
  column?: string,
): void {
  const formatted =
    rowNumber !== undefined && !message.startsWith('row ')
      ? `row ${rowNumber}: ${message}`
      : message;
  issues.push({ fileType, severity, message: formatted, rowNumber, column });
}

function getEnabledLangs(langs?: readonly LanguageCode[]): LanguageCode[] {
  if (!langs || langs.length === 0) return [...SUPPORTED_LANGUAGE_CODES];
  const ordered = SUPPORTED_LANGUAGE_CODES.filter((l) => langs.includes(l));
  return ordered.includes('en') ? ordered : ['en', ...ordered];
}

function validateHeaderAndColumns(
  fileType: CsvFileType,
  parsed: ParsedCsvData,
  enabledLanguages: readonly LanguageCode[],
): { fileErrors: string[]; issues: CsvIssue[]; ignoredCols: Set<string> } {
  const spec = CSV_FILE_SPECS[fileType];
  const fileErrors = [...parsed.parseErrors];
  const issues: CsvIssue[] = parsed.warnings.map((message) => ({
    fileType,
    severity: 'warning',
    message,
  }));
  const ignoredCols = new Set<string>();

  for (const err of parsed.parseErrors) {
    issues.push({ fileType, severity: 'error', message: err });
  }

  if (parsed.headers.length === 0) {
    return { fileErrors, issues, ignoredCols };
  }

  const headerSet = new Set(parsed.headers);
  const specSet = new Set(spec.columns);
  const enabledSet = new Set(enabledLanguages);

  // Required structural + English columns
  for (const req of spec.requiredBaseColumns) {
    if (!headerSet.has(req)) {
      const msg = `missing required column "${req}" in ${spec.filename}`;
      fileErrors.push(msg);
      issues.push({ fileType, severity: 'error', message: msg, column: req });
    }
  }

  // Required columns for other enabled languages (where spec marks conditional)
  if (spec.localizedRequiredPrefixes) {
    for (const prefix of spec.localizedRequiredPrefixes) {
      for (const lang of enabledLanguages) {
        if (lang === 'en') continue;
        const col = `${prefix}_${lang}`;
        if (!headerSet.has(col)) {
          const msg = `missing required column "${col}" in ${spec.filename}`;
          fileErrors.push(msg);
          issues.push({ fileType, severity: 'error', message: msg, column: col });
        }
      }
    }
  }

  for (const col of parsed.headers) {
    if (!col) continue;
    if (!specSet.has(col)) {
      const msg = `unknown column "${col}" ignored`;
      issues.push({ fileType, severity: 'warning', message: msg, column: col });
      ignoredCols.add(col);
      continue;
    }

    const colLang = extractColumnLanguage(col);
    if (colLang && !enabledSet.has(colLang)) {
      const msg = `column "${col}" ignored because "${colLang}" is not enabled in this dataset`;
      issues.push({ fileType, severity: 'warning', message: msg, column: col });
      ignoredCols.add(col);
    }
  }

  return { fileErrors, issues, ignoredCols };
}

function checkNoLiteralPipeInScalar(
  raw: string,
  column: string,
  fileType: CsvFileType,
  rowNumber: number,
  rowErrors: CsvIssue[],
): void {
  if (raw.includes('|')) {
    pushIssue(
      rowErrors,
      fileType,
      'error',
      'literal pipe "|" inside quoted value is not allowed',
      rowNumber,
      column,
    );
  }
}

function checkTodoVerify(
  value: string,
  column: string,
  fileType: CsvFileType,
  rowNumber: number,
  rowWarnings: CsvIssue[],
): void {
  if (value.includes('TODO-VERIFY')) {
    pushIssue(
      rowWarnings,
      fileType,
      'warning',
      `field ${column} contains "TODO-VERIFY" and must be verified before publishing`,
      rowNumber,
      column,
    );
  }
}

function parseBooleanCell(
  raw: string,
  column: string,
  fileType: CsvFileType,
  rowNumber: number,
  rowErrors: CsvIssue[],
): boolean | null {
  const norm = raw.trim().toLowerCase();
  if (norm === 'true' || norm === 'yes' || norm === '1') return true;
  if (norm === 'false' || norm === 'no' || norm === '0') return false;
  pushIssue(
    rowErrors,
    fileType,
    'error',
    `invalid boolean "${raw.trim()}" in ${column} (expected TRUE or FALSE)`,
    rowNumber,
    column,
  );
  return null;
}

function parseIntegerCell(
  raw: string,
  column: string,
  minValue: number,
  fileType: CsvFileType,
  rowNumber: number,
  rowErrors: CsvIssue[],
): number | null {
  const trimmed = raw.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    pushIssue(
      rowErrors,
      fileType,
      'error',
      `invalid integer "${trimmed}" in ${column}`,
      rowNumber,
      column,
    );
    return null;
  }
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < minValue) {
    pushIssue(
      rowErrors,
      fileType,
      'error',
      `${column} must be an integer >= ${minValue} (got ${trimmed})`,
      rowNumber,
      column,
    );
    return null;
  }
  return num;
}

function parsePipeList(
  raw: string,
  column: string,
  fileType: CsvFileType,
  rowNumber: number,
  rowWarnings: CsvIssue[],
  options: { preserveEmptySlotsForAlignment?: boolean } = {},
): string[] {
  const trimmed = raw.trim();
  if (trimmed === '') return [];

  const rawParts = raw.split('|').map((item) => item.trim());
  const nonEmpty: string[] = [];
  let hadEmptySlot = false;

  for (const part of rawParts) {
    if (part.length === 0) {
      hadEmptySlot = true;
    } else {
      nonEmpty.push(part);
    }
  }

  if (hadEmptySlot) {
    pushIssue(
      rowWarnings,
      fileType,
      'warning',
      `empty list item dropped in ${column}`,
      rowNumber,
      column,
    );
  }

  return options.preserveEmptySlotsForAlignment ? rawParts : nonEmpty;
}

export function normalizePhoneValue(
  raw: string,
  column: string,
  fileType: CsvFileType,
  rowNumber: number,
  rowWarnings: CsvIssue[],
): string {
  const collapsed = raw.trim().replace(/\s+/g, ' ');
  if (SCIENTIFIC_NUMBER_REGEX.test(collapsed)) {
    pushIssue(
      rowWarnings,
      fileType,
      'warning',
      `phone number "${collapsed}" looks like Excel scientific notation; format column as Text`,
      rowNumber,
      column,
    );
  }
  return collapsed;
}

function readL10nFromRow(
  row: Record<string, string>,
  prefix: string,
  enabledLanguages: readonly LanguageCode[],
  ignoredCols: ReadonlySet<string>,
  options: {
    requiredEnglish: boolean;
    warnMissingTranslations: boolean;
    fileType: CsvFileType;
    rowNumber: number;
    rowErrors: CsvIssue[];
    rowWarnings: CsvIssue[];
  },
): L10n | undefined {
  const enCol = `${prefix}_en`;
  const enRaw = (row[enCol] ?? '').trim();
  checkNoLiteralPipeInScalar(enRaw, enCol, options.fileType, options.rowNumber, options.rowErrors);
  checkTodoVerify(enRaw, enCol, options.fileType, options.rowNumber, options.rowWarnings);

  if (options.requiredEnglish && enRaw.length === 0) {
    pushIssue(
      options.rowErrors,
      options.fileType,
      'error',
      `missing required English text in ${enCol}`,
      options.rowNumber,
      enCol,
    );
  }

  const result: Record<string, string> = {};
  if (enRaw.length > 0) {
    result.en = enRaw;
  }

  for (const lang of enabledLanguages) {
    if (lang === 'en') continue;
    const col = `${prefix}_${lang}`;
    if (ignoredCols.has(col)) continue;
    const val = (row[col] ?? '').trim();
    checkNoLiteralPipeInScalar(val, col, options.fileType, options.rowNumber, options.rowErrors);
    checkTodoVerify(val, col, options.fileType, options.rowNumber, options.rowWarnings);

    if (val.length > 0) {
      result[lang] = val;
    } else if (options.warnMissingTranslations && enRaw.length > 0) {
      pushIssue(
        options.rowWarnings,
        options.fileType,
        'warning',
        `${col} is empty (translation missing)`,
        options.rowNumber,
        col,
      );
    }
  }

  if (Object.keys(result).length === 0) {
    return undefined;
  }
  return result as L10n;
}

function readTermMapFromRow(
  row: Record<string, string>,
  prefix: string,
  enabledLanguages: readonly LanguageCode[],
  ignoredCols: ReadonlySet<string>,
  fileType: CsvFileType,
  rowNumber: number,
  rowWarnings: CsvIssue[],
): TermMap {
  const out: TermMap = {};
  for (const lang of enabledLanguages) {
    const col = `${prefix}_${lang}`;
    if (ignoredCols.has(col)) continue;
    const items = parsePipeList(row[col] ?? '', col, fileType, rowNumber, rowWarnings);
    if (items.length > 0) {
      for (const item of items) {
        checkTodoVerify(item, col, fileType, rowNumber, rowWarnings);
      }
      out[lang] = items;
    }
  }

  const romanCol = `${prefix}_roman`;
  if (!ignoredCols.has(romanCol)) {
    const romanItems = parsePipeList(
      row[romanCol] ?? '',
      romanCol,
      fileType,
      rowNumber,
      rowWarnings,
    );
    if (romanItems.length > 0) {
      out.roman = romanItems;
    }
  }

  return out;
}

/**
 * Formats a `Date` into `YYYY-MM-DD HH:mm` components in the target IANA timezone.
 */
function getZonedWallParts(
  date: Date,
  timeZone: string,
): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(date);
  const lookup = (type: string): number => Number(parts.find((p) => p.type === type)?.value ?? '0');
  return {
    year: lookup('year'),
    month: lookup('month'),
    day: lookup('day'),
    hour: lookup('hour'),
    minute: lookup('minute'),
    second: lookup('second'),
  };
}

/**
 * Converts a local wall-clock timestamp `YYYY-MM-DD HH:mm` in `timeZone`
 * into an ISO-8601 string with explicit UTC offset (e.g. `2026-12-08T08:00:00+05:30`).
 */
export function localDateTimeToIsoInTimezone(localStr: string, timeZone: string): string | null {
  const match = DATETIME_LOCAL_REGEX.exec(localStr.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    return null;
  }

  // Validate actual calendar date (e.g. reject Feb 30)
  const calendarCheck = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  if (
    calendarCheck.getUTCFullYear() !== year ||
    calendarCheck.getUTCMonth() !== month - 1 ||
    calendarCheck.getUTCDate() !== day
  ) {
    return null;
  }

  const targetAsUtc = calendarCheck.getTime();
  // First estimate offset at targetAsUtc
  const wall1 = getZonedWallParts(new Date(targetAsUtc), timeZone);
  const wall1AsUtc = Date.UTC(
    wall1.year,
    wall1.month - 1,
    wall1.day,
    wall1.hour,
    wall1.minute,
    wall1.second,
  );
  let actualUtc = targetAsUtc - (wall1AsUtc - targetAsUtc);

  // Refine once in case of DST boundary
  const wall2 = getZonedWallParts(new Date(actualUtc), timeZone);
  const wall2AsUtc = Date.UTC(
    wall2.year,
    wall2.month - 1,
    wall2.day,
    wall2.hour,
    wall2.minute,
    wall2.second,
  );
  actualUtc = actualUtc + (targetAsUtc - wall2AsUtc);

  const finalWall = getZonedWallParts(new Date(actualUtc), timeZone);
  const finalWallAsUtc = Date.UTC(
    finalWall.year,
    finalWall.month - 1,
    finalWall.day,
    finalWall.hour,
    finalWall.minute,
    finalWall.second,
  );
  const offsetMinutes = Math.round((finalWallAsUtc - actualUtc) / 60000);

  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absMins = Math.abs(offsetMinutes);
  const offH = String(Math.floor(absMins / 60)).padStart(2, '0');
  const offM = String(absMins % 60).padStart(2, '0');

  return `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:00${sign}${offH}:${offM}`;
}

/**
 * Formats an ISO-8601 timestamp into local wall-clock `YYYY-MM-DD HH:mm` in `timeZone`.
 */
export function isoToLocalDateTimeInTimezone(isoStr: string, timeZone: string): string {
  const parsed = new Date(isoStr);
  if (Number.isNaN(parsed.getTime())) return isoStr;
  const parts = getZonedWallParts(parsed, timeZone);
  return `${String(parts.year).padStart(4, '0')}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')} ${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
}

function validateCalendarDate(dateStr: string): boolean {
  if (!DATE_YYYY_MM_DD_REGEX.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return check.getUTCFullYear() === y && check.getUTCMonth() === m - 1 && check.getUTCDate() === d;
}

// ---------- Individual CSV Importers ----------

export function mapLocationsCsv(
  rawText: string,
  options: CsvImportOptions & { filename?: string; invalidUtf8?: boolean } = {},
): CsvMappedFileResult<Location> {
  const fileType: CsvFileType = 'locations';
  const enabledLanguages = getEnabledLangs(options.enabledLanguages);
  const parsed = parseCsvText(rawText, {
    filename: options.filename ?? 'locations.csv',
    invalidUtf8: options.invalidUtf8,
  });
  const { fileErrors, issues, ignoredCols } = validateHeaderAndColumns(
    fileType,
    parsed,
    enabledLanguages,
  );

  const items: Location[] = [];
  const rowNumbers = new Map<string, number>();
  const seenIds = new Map<string, number>();
  const parsedRows: CsvMappedFileResult<Location>['parsedRows'] = [];
  const defaultUpdatedAt = options.defaultUpdatedAt ?? new Date().toISOString();

  if (fileErrors.length > 0) {
    return { fileType, items, rowNumbers, parsedRows, fileErrors, issues };
  }

  for (const row of parsed.rows) {
    const r = row.values;
    const rn = row.rowNumber;
    const rowErrors: CsvIssue[] = [];
    const rowWarnings: CsvIssue[] = [];

    const id = (r.id ?? '').trim().toUpperCase();
    const rawId = (r.id ?? '').trim();
    if (!LocationIdSchema.safeParse(rawId).success) {
      pushIssue(
        rowErrors,
        fileType,
        'error',
        `invalid id "${rawId}" (must match ^[A-Z0-9]+(-[A-Z0-9]+)*$)`,
        rn,
        'id',
      );
    } else if (seenIds.has(rawId)) {
      pushIssue(
        rowErrors,
        fileType,
        'error',
        `duplicate id "${rawId}" (first seen at row ${seenIds.get(rawId)})`,
        rn,
        'id',
      );
    } else {
      seenIds.set(rawId, rn);
      rowNumbers.set(rawId, rn);
    }

    const rawCategory = (r.category ?? '').trim().toLowerCase();
    if (!LocationCategorySchema.safeParse(rawCategory).success) {
      pushIssue(
        rowErrors,
        fileType,
        'error',
        `unknown category "${(r.category ?? '').trim()}" (expected ${LOCATION_CATEGORIES.join(', ')})`,
        rn,
        'category',
      );
    }

    const deleted = parseBooleanCell(r.deleted ?? 'FALSE', 'deleted', fileType, rn, rowErrors);
    const open24x7 = parseBooleanCell(r.open24x7 ?? 'FALSE', 'open24x7', fileType, rn, rowErrors);

    const name = readL10nFromRow(r, 'name', enabledLanguages, ignoredCols, {
      requiredEnglish: true,
      warnMissingTranslations: true,
      fileType,
      rowNumber: rn,
      rowErrors,
      rowWarnings,
    });

    const altNames = readTermMapFromRow(
      r,
      'altNames',
      enabledLanguages,
      ignoredCols,
      fileType,
      rn,
      rowWarnings,
    );

    const description = readL10nFromRow(r, 'description', enabledLanguages, ignoredCols, {
      requiredEnglish: false,
      warnMissingTranslations: true,
      fileType,
      rowNumber: rn,
      rowErrors,
      rowWarnings,
    });

    const whereText = readL10nFromRow(r, 'whereText', enabledLanguages, ignoredCols, {
      requiredEnglish: true,
      warnMissingTranslations: true,
      fileType,
      rowNumber: rn,
      rowErrors,
      rowWarnings,
    });

    const tags = parsePipeList(r.tags ?? '', 'tags', fileType, rn, rowWarnings);

    const weekly: Record<(typeof WEEKDAYS)[number], TimePair[]> = {
      mon: [],
      tue: [],
      wed: [],
      thu: [],
      fri: [],
      sat: [],
      sun: [],
    };
    let allEmptyTimings = true;
    for (const day of WEEKDAYS) {
      const col = `timings_${day}`;
      const cell = r[col] ?? '';
      if (cell.trim().length > 0) allEmptyTimings = false;
      const tRes = parseTimingCell(cell);
      for (const err of tRes.errors) {
        pushIssue(rowErrors, fileType, 'error', err, rn, col);
      }
      for (const warn of tRes.warnings) {
        pushIssue(rowWarnings, fileType, 'warning', warn, rn, col);
      }
      weekly[day] = tRes.intervals;
    }

    if (open24x7 === true && allEmptyTimings) {
      for (const day of WEEKDAYS) {
        weekly[day] = [['00:00', '23:59']];
      }
    }

    // Contacts alignment
    const contactPhones = parsePipeList(
      r.contacts_phone ?? '',
      'contacts_phone',
      fileType,
      rn,
      rowWarnings,
    ).map((p) => normalizePhoneValue(p, 'contacts_phone', fileType, rn, rowWarnings));
    const contactLabelsByLang: Record<string, string[]> = {};
    for (const lang of enabledLanguages) {
      const col = `contacts_label_${lang}`;
      if (ignoredCols.has(col)) continue;
      contactLabelsByLang[lang] = parsePipeList(r[col] ?? '', col, fileType, rn, rowWarnings);
    }
    const contactLabelsEn = contactLabelsByLang.en ?? [];
    if (contactLabelsEn.length !== contactPhones.length) {
      pushIssue(
        rowErrors,
        fileType,
        'error',
        `contacts_label_en has ${contactLabelsEn.length} items but contacts_phone has ${contactPhones.length}`,
        rn,
        'contacts_phone',
      );
    }
    for (const lang of enabledLanguages) {
      if (lang === 'en') continue;
      const list = contactLabelsByLang[lang] ?? [];
      if (contactLabelsEn.length > 0 && list.length !== contactLabelsEn.length) {
        pushIssue(
          rowWarnings,
          fileType,
          'warning',
          `contacts_label_${lang} has ${list.length} items while contacts_label_en has ${contactLabelsEn.length}`,
          rn,
          `contacts_label_${lang}`,
        );
      }
    }
    const contacts: Location['contacts'] = contactPhones.map((phone, idx) => {
      const label: Record<string, string> = {
        en: contactLabelsEn[idx] ?? '',
      };
      for (const lang of enabledLanguages) {
        if (lang === 'en') continue;
        const val = contactLabelsByLang[lang]?.[idx];
        if (val && val.trim().length > 0) {
          label[lang] = val;
        }
      }
      return { label: label as L10n, phone };
    });

    // Documents alignment
    const docLabelsByLang: Record<string, string[]> = {};
    for (const lang of enabledLanguages) {
      const col = `documents_${lang}`;
      if (ignoredCols.has(col)) continue;
      docLabelsByLang[lang] = parsePipeList(r[col] ?? '', col, fileType, rn, rowWarnings);
    }
    const docsEn = docLabelsByLang.en ?? [];
    for (const lang of enabledLanguages) {
      if (lang === 'en') continue;
      const list = docLabelsByLang[lang] ?? [];
      if (list.length !== docsEn.length) {
        pushIssue(
          rowWarnings,
          fileType,
          'warning',
          `documents_${lang} has ${list.length} items while documents_en has ${docsEn.length}`,
          rn,
          `documents_${lang}`,
        );
      }
    }
    const documents: Location['documents'] = docsEn.map((enVal, idx) => {
      const label: Record<string, string> = { en: enVal };
      for (const lang of enabledLanguages) {
        if (lang === 'en') continue;
        const val = docLabelsByLang[lang]?.[idx];
        if (val && val.trim().length > 0) {
          label[lang] = val;
        }
      }
      return { label: label as L10n };
    });

    const nearbyIds = parsePipeList(r.nearbyIds ?? '', 'nearbyIds', fileType, rn, rowWarnings);

    const reviewedBy: Location['reviewedBy'] = {};
    for (const lang of enabledLanguages) {
      if (lang === 'en') continue;
      const col = `reviewedBy_${lang}`;
      if (ignoredCols.has(col)) continue;
      const val = (r[col] ?? '').trim();
      if (val.length > 0) {
        reviewedBy[lang] = val;
      }
    }

    let built: Location | null = null;
    if (rowErrors.length === 0 && name && whereText && deleted !== null && open24x7 !== null) {
      const candidate: Location = {
        id: rawId,
        category: rawCategory as Location['category'],
        name,
        altNames,
        ...(description && description.en ? { description } : {}),
        whereText,
        tags,
        timings: { weekly },
        open24x7,
        contacts,
        documents,
        nearbyIds,
        reviewedBy,
        updatedAt: defaultUpdatedAt,
        deleted,
      };
      const zodRes = LocationSchema.safeParse(candidate);
      if (!zodRes.success) {
        for (const zErr of zodRes.error.issues) {
          pushIssue(
            rowErrors,
            fileType,
            'error',
            `${zErr.path.join('.') || 'row'}: ${zErr.message}`,
            rn,
          );
        }
      } else {
        built = zodRes.data;
        items.push(built);
      }
    }

    issues.push(...rowErrors, ...rowWarnings);
    parsedRows.push({
      rowNumber: rn,
      key: rawId || id,
      item: built,
      errors: rowErrors,
      warnings: rowWarnings,
    });
  }

  return { fileType, items, rowNumbers, parsedRows, fileErrors, issues };
}

export function mapJourneysAndStepsCsv(
  journeysRawText: string,
  stepsRawText: string,
  options: CsvImportOptions & {
    journeysFilename?: string;
    stepsFilename?: string;
    journeysInvalidUtf8?: boolean;
    stepsInvalidUtf8?: boolean;
  } = {},
): {
  journeys: Journey[];
  journeysFile: CsvMappedFileResult<{ id: string; role: Journey['role']; title: L10n }>;
  stepsFile: CsvMappedFileResult<{
    journeyId: string;
    order: number;
    step: Journey['steps'][number];
  }>;
  issues: CsvIssue[];
} {
  const enabledLanguages = getEnabledLangs(options.enabledLanguages);

  // 1. Parse journeys.csv
  const jParsed = parseCsvText(journeysRawText, {
    filename: options.journeysFilename ?? 'journeys.csv',
    invalidUtf8: options.journeysInvalidUtf8,
  });
  const jHdr = validateHeaderAndColumns('journeys', jParsed, enabledLanguages);
  const jIssues = [...jHdr.issues];
  const jRowNumbers = new Map<string, number>();
  const jParsedRows: CsvMappedFileResult<{
    id: string;
    role: Journey['role'];
    title: L10n;
  }>['parsedRows'] = [];
  const jItems: Array<{ id: string; role: Journey['role']; title: L10n }> = [];
  const seenJourneyIds = new Map<string, number>();
  const seenRoles = new Map<string, number>();

  if (jHdr.fileErrors.length === 0) {
    for (const row of jParsed.rows) {
      const r = row.values;
      const rn = row.rowNumber;
      const rowErrors: CsvIssue[] = [];
      const rowWarnings: CsvIssue[] = [];

      const id = (r.id ?? '').trim();
      if (!id) {
        pushIssue(rowErrors, 'journeys', 'error', 'missing required id', rn, 'id');
      } else if (seenJourneyIds.has(id)) {
        pushIssue(
          rowErrors,
          'journeys',
          'error',
          `duplicate id "${id}" (first seen at row ${seenJourneyIds.get(id)})`,
          rn,
          'id',
        );
      } else {
        seenJourneyIds.set(id, rn);
        jRowNumbers.set(id, rn);
      }

      const roleRaw = (r.role ?? '').trim();
      if (!(USER_ROLES as readonly string[]).includes(roleRaw)) {
        pushIssue(
          rowErrors,
          'journeys',
          'error',
          `unknown role "${roleRaw}" (expected ${USER_ROLES.join(', ')})`,
          rn,
          'role',
        );
      } else if (seenRoles.has(roleRaw)) {
        pushIssue(
          rowErrors,
          'journeys',
          'error',
          `duplicate role "${roleRaw}" (first seen at row ${seenRoles.get(roleRaw)})`,
          rn,
          'role',
        );
      } else {
        seenRoles.set(roleRaw, rn);
      }

      const title = readL10nFromRow(r, 'title', enabledLanguages, jHdr.ignoredCols, {
        requiredEnglish: true,
        warnMissingTranslations: true,
        fileType: 'journeys',
        rowNumber: rn,
        rowErrors,
        rowWarnings,
      });

      let built: { id: string; role: Journey['role']; title: L10n } | null = null;
      if (rowErrors.length === 0 && id && title) {
        built = { id, role: roleRaw as Journey['role'], title };
        jItems.push(built);
      }

      jIssues.push(...rowErrors, ...rowWarnings);
      jParsedRows.push({
        rowNumber: rn,
        key: id,
        item: built,
        errors: rowErrors,
        warnings: rowWarnings,
      });
    }
  }

  // 2. Parse journey_steps.csv
  const sParsed = parseCsvText(stepsRawText, {
    filename: options.stepsFilename ?? 'journey_steps.csv',
    invalidUtf8: options.stepsInvalidUtf8,
  });
  const sHdr = validateHeaderAndColumns('journey_steps', sParsed, enabledLanguages);
  const sIssues = [...sHdr.issues];
  const sRowNumbers = new Map<string, number>();
  const sParsedRows: CsvMappedFileResult<{
    journeyId: string;
    order: number;
    step: Journey['steps'][number];
  }>['parsedRows'] = [];
  const sItems: Array<{ journeyId: string; order: number; step: Journey['steps'][number] }> = [];
  const seenCompositeKeys = new Map<string, number>();

  if (sHdr.fileErrors.length === 0) {
    for (const row of sParsed.rows) {
      const r = row.values;
      const rn = row.rowNumber;
      const rowErrors: CsvIssue[] = [];
      const rowWarnings: CsvIssue[] = [];

      const journeyId = (r.journeyId ?? '').trim();
      if (!journeyId) {
        pushIssue(rowErrors, 'journey_steps', 'error', 'missing journeyId', rn, 'journeyId');
      } else if (jHdr.fileErrors.length === 0 && !seenJourneyIds.has(journeyId)) {
        pushIssue(
          rowErrors,
          'journey_steps',
          'error',
          `journeyId "${journeyId}" not found in journeys.csv`,
          rn,
          'journeyId',
        );
      }

      const order = parseIntegerCell(r.order ?? '', 'order', 1, 'journey_steps', rn, rowErrors);
      const compKey = `${journeyId}#${order ?? ''}`;
      if (journeyId && order !== null) {
        if (seenCompositeKeys.has(compKey)) {
          pushIssue(
            rowErrors,
            'journey_steps',
            'error',
            `duplicate step order ${order} for journey "${journeyId}" (first seen at row ${seenCompositeKeys.get(compKey)})`,
            rn,
            'order',
          );
        } else {
          seenCompositeKeys.set(compKey, rn);
          sRowNumbers.set(compKey, rn);
        }
      }

      const locationId = (r.locationId ?? '').trim();
      if (!LocationIdSchema.safeParse(locationId).success) {
        pushIssue(
          rowErrors,
          'journey_steps',
          'error',
          `invalid locationId "${locationId}"`,
          rn,
          'locationId',
        );
      }

      const note = readL10nFromRow(r, 'note', enabledLanguages, sHdr.ignoredCols, {
        requiredEnglish: false,
        warnMissingTranslations: true,
        fileType: 'journey_steps',
        rowNumber: rn,
        rowErrors,
        rowWarnings,
      });

      let built: { journeyId: string; order: number; step: Journey['steps'][number] } | null = null;
      if (rowErrors.length === 0 && journeyId && order !== null) {
        const step: Journey['steps'][number] = {
          order,
          locationId,
          ...(note && note.en ? { note } : {}),
        };
        built = { journeyId, order, step };
        sItems.push(built);
      }

      sIssues.push(...rowErrors, ...rowWarnings);
      sParsedRows.push({
        rowNumber: rn,
        key: compKey,
        item: built,
        errors: rowErrors,
        warnings: rowWarnings,
      });
    }
  }

  // 3. Join journeys + steps and enforce contiguous orders starting at 1
  const journeys: Journey[] = [];
  const extraIssues: CsvIssue[] = [];

  for (const j of jItems) {
    const matching = sItems.filter((s) => s.journeyId === j.id).sort((a, b) => a.order - b.order);

    let contiguousOk = true;
    if (matching.length === 0) {
      contiguousOk = false;
      pushIssue(
        extraIssues,
        'journeys',
        'error',
        `journey "${j.id}" has 0 steps in journey_steps.csv`,
        jRowNumbers.get(j.id),
      );
    } else {
      for (let idx = 0; idx < matching.length; idx += 1) {
        const stepEntry = matching[idx]!;
        const expectedOrder = idx + 1;
        if (stepEntry.order !== expectedOrder) {
          contiguousOk = false;
          const rn = sRowNumbers.get(`${j.id}#${stepEntry.order}`);
          pushIssue(
            extraIssues,
            'journey_steps',
            'error',
            `journey "${j.id}" step order expected ${expectedOrder}, got ${stepEntry.order} (gaps are not allowed)`,
            rn,
            'order',
          );
          break;
        }
      }
    }

    if (contiguousOk) {
      const candidate: Journey = {
        role: j.role,
        title: j.title,
        steps: matching.map((m) => m.step),
      };
      const zodRes = JourneySchema.safeParse(candidate);
      if (!zodRes.success) {
        for (const zErr of zodRes.error.issues) {
          pushIssue(
            extraIssues,
            'journeys',
            'error',
            `${zErr.path.join('.')}: ${zErr.message}`,
            jRowNumbers.get(j.id),
          );
        }
      } else {
        journeys.push(zodRes.data);
      }
    }
  }

  return {
    journeys,
    journeysFile: {
      fileType: 'journeys',
      items: jItems,
      rowNumbers: jRowNumbers,
      parsedRows: jParsedRows,
      fileErrors: jHdr.fileErrors,
      issues: [...jIssues, ...extraIssues.filter((i) => i.fileType === 'journeys')],
    },
    stepsFile: {
      fileType: 'journey_steps',
      items: sItems,
      rowNumbers: sRowNumbers,
      parsedRows: sParsedRows,
      fileErrors: sHdr.fileErrors,
      issues: [...sIssues, ...extraIssues.filter((i) => i.fileType === 'journey_steps')],
    },
    issues: [...jIssues, ...sIssues, ...extraIssues],
  };
}

export function mapSituationsCsv(
  rawText: string,
  options: CsvImportOptions & { filename?: string; invalidUtf8?: boolean } = {},
): CsvMappedFileResult<Situation> {
  const fileType: CsvFileType = 'situations';
  const enabledLanguages = getEnabledLangs(options.enabledLanguages);
  const parsed = parseCsvText(rawText, {
    filename: options.filename ?? 'situations.csv',
    invalidUtf8: options.invalidUtf8,
  });
  const { fileErrors, issues, ignoredCols } = validateHeaderAndColumns(
    fileType,
    parsed,
    enabledLanguages,
  );

  const items: Situation[] = [];
  const rowNumbers = new Map<string, number>();
  const seenIds = new Map<string, number>();
  const parsedRows: CsvMappedFileResult<Situation>['parsedRows'] = [];

  if (fileErrors.length > 0) {
    return { fileType, items, rowNumbers, parsedRows, fileErrors, issues };
  }

  for (const row of parsed.rows) {
    const r = row.values;
    const rn = row.rowNumber;
    const rowErrors: CsvIssue[] = [];
    const rowWarnings: CsvIssue[] = [];

    const id = (r.id ?? '').trim();
    if (!id) {
      pushIssue(rowErrors, fileType, 'error', 'missing required id', rn, 'id');
    } else if (seenIds.has(id)) {
      pushIssue(
        rowErrors,
        fileType,
        'error',
        `duplicate id "${id}" (first seen at row ${seenIds.get(id)})`,
        rn,
        'id',
      );
    } else {
      seenIds.set(id, rn);
      rowNumbers.set(id, rn);
    }

    const isEmergency = parseBooleanCell(
      r.isEmergency ?? 'FALSE',
      'isEmergency',
      fileType,
      rn,
      rowErrors,
    );
    const phrases = readTermMapFromRow(
      r,
      'phrases',
      enabledLanguages,
      ignoredCols,
      fileType,
      rn,
      rowWarnings,
    );
    if (!phrases.en || phrases.en.length === 0) {
      pushIssue(
        rowErrors,
        fileType,
        'error',
        'missing required English text in phrases_en',
        rn,
        'phrases_en',
      );
    }
    const tags = parsePipeList(r.tags ?? '', 'tags', fileType, rn, rowWarnings);
    const locationIds = parsePipeList(
      r.locationIds ?? '',
      'locationIds',
      fileType,
      rn,
      rowWarnings,
    );
    if (locationIds.length === 0) {
      pushIssue(
        rowErrors,
        fileType,
        'error',
        'locationIds must contain at least 1 id',
        rn,
        'locationIds',
      );
    }

    let built: Situation | null = null;
    if (rowErrors.length === 0 && id && isEmergency !== null) {
      const candidate: Situation = { id, phrases, tags, locationIds, isEmergency };
      const zodRes = SituationSchema.safeParse(candidate);
      if (!zodRes.success) {
        for (const zErr of zodRes.error.issues) {
          pushIssue(rowErrors, fileType, 'error', `${zErr.path.join('.')}: ${zErr.message}`, rn);
        }
      } else {
        built = zodRes.data;
        items.push(built);
      }
    }

    issues.push(...rowErrors, ...rowWarnings);
    parsedRows.push({
      rowNumber: rn,
      key: id,
      item: built,
      errors: rowErrors,
      warnings: rowWarnings,
    });
  }

  return { fileType, items, rowNumbers, parsedRows, fileErrors, issues };
}

export function mapAmbiguityAndOptionsCsv(
  ambiguityRawText: string,
  optionsRawText: string,
  options: CsvImportOptions & {
    ambiguityFilename?: string;
    optionsFilename?: string;
    ambiguityInvalidUtf8?: boolean;
    optionsInvalidUtf8?: boolean;
  } = {},
): {
  ambiguity: AmbiguityGroup[];
  ambiguityFile: CsvMappedFileResult<{ id: string; terms: TermMap }>;
  optionsFile: CsvMappedFileResult<{
    ambiguityId: string;
    order: number;
    option: AmbiguityGroup['options'][number];
  }>;
  issues: CsvIssue[];
} {
  const enabledLanguages = getEnabledLangs(options.enabledLanguages);

  // 1. Parse ambiguity.csv
  const aParsed = parseCsvText(ambiguityRawText, {
    filename: options.ambiguityFilename ?? 'ambiguity.csv',
    invalidUtf8: options.ambiguityInvalidUtf8,
  });
  const aHdr = validateHeaderAndColumns('ambiguity', aParsed, enabledLanguages);
  const aIssues = [...aHdr.issues];
  const aRowNumbers = new Map<string, number>();
  const aParsedRows: CsvMappedFileResult<{ id: string; terms: TermMap }>['parsedRows'] = [];
  const aItems: Array<{ id: string; terms: TermMap }> = [];
  const seenIds = new Map<string, number>();

  if (aHdr.fileErrors.length === 0) {
    for (const row of aParsed.rows) {
      const r = row.values;
      const rn = row.rowNumber;
      const rowErrors: CsvIssue[] = [];
      const rowWarnings: CsvIssue[] = [];

      const id = (r.id ?? '').trim();
      if (!id) {
        pushIssue(rowErrors, 'ambiguity', 'error', 'missing required id', rn, 'id');
      } else if (seenIds.has(id)) {
        pushIssue(
          rowErrors,
          'ambiguity',
          'error',
          `duplicate id "${id}" (first seen at row ${seenIds.get(id)})`,
          rn,
          'id',
        );
      } else {
        seenIds.set(id, rn);
        aRowNumbers.set(id, rn);
      }

      const terms = readTermMapFromRow(
        r,
        'terms',
        enabledLanguages,
        aHdr.ignoredCols,
        'ambiguity',
        rn,
        rowWarnings,
      );

      let built: { id: string; terms: TermMap } | null = null;
      if (rowErrors.length === 0 && id) {
        built = { id, terms };
        aItems.push(built);
      }

      aIssues.push(...rowErrors, ...rowWarnings);
      aParsedRows.push({
        rowNumber: rn,
        key: id,
        item: built,
        errors: rowErrors,
        warnings: rowWarnings,
      });
    }
  }

  // 2. Parse ambiguity_options.csv
  const oParsed = parseCsvText(optionsRawText, {
    filename: options.optionsFilename ?? 'ambiguity_options.csv',
    invalidUtf8: options.optionsInvalidUtf8,
  });
  const oHdr = validateHeaderAndColumns('ambiguity_options', oParsed, enabledLanguages);
  const oIssues = [...oHdr.issues];
  const oRowNumbers = new Map<string, number>();
  const oParsedRows: CsvMappedFileResult<{
    ambiguityId: string;
    order: number;
    option: AmbiguityGroup['options'][number];
  }>['parsedRows'] = [];
  const oItems: Array<{
    ambiguityId: string;
    order: number;
    option: AmbiguityGroup['options'][number];
  }> = [];
  const seenCompKeys = new Map<string, number>();

  if (oHdr.fileErrors.length === 0) {
    for (const row of oParsed.rows) {
      const r = row.values;
      const rn = row.rowNumber;
      const rowErrors: CsvIssue[] = [];
      const rowWarnings: CsvIssue[] = [];

      const ambiguityId = (r.ambiguityId ?? '').trim();
      if (!ambiguityId) {
        pushIssue(
          rowErrors,
          'ambiguity_options',
          'error',
          'missing ambiguityId',
          rn,
          'ambiguityId',
        );
      } else if (aHdr.fileErrors.length === 0 && !seenIds.has(ambiguityId)) {
        pushIssue(
          rowErrors,
          'ambiguity_options',
          'error',
          `ambiguityId "${ambiguityId}" not found in ambiguity.csv`,
          rn,
          'ambiguityId',
        );
      }

      const order = parseIntegerCell(r.order ?? '', 'order', 1, 'ambiguity_options', rn, rowErrors);
      const compKey = `${ambiguityId}#${order ?? ''}`;
      if (ambiguityId && order !== null) {
        if (seenCompKeys.has(compKey)) {
          pushIssue(
            rowErrors,
            'ambiguity_options',
            'error',
            `duplicate option order ${order} for ambiguity group "${ambiguityId}"`,
            rn,
            'order',
          );
        } else {
          seenCompKeys.set(compKey, rn);
          oRowNumbers.set(compKey, rn);
        }
      }

      const locationId = (r.locationId ?? '').trim();
      if (!LocationIdSchema.safeParse(locationId).success) {
        pushIssue(
          rowErrors,
          'ambiguity_options',
          'error',
          `invalid locationId "${locationId}"`,
          rn,
          'locationId',
        );
      }

      const difference = readL10nFromRow(r, 'difference', enabledLanguages, oHdr.ignoredCols, {
        requiredEnglish: true,
        warnMissingTranslations: true,
        fileType: 'ambiguity_options',
        rowNumber: rn,
        rowErrors,
        rowWarnings,
      });

      let built: {
        ambiguityId: string;
        order: number;
        option: AmbiguityGroup['options'][number];
      } | null = null;
      if (rowErrors.length === 0 && ambiguityId && order !== null && difference) {
        built = {
          ambiguityId,
          order,
          option: { locationId, difference },
        };
        oItems.push(built);
      }

      oIssues.push(...rowErrors, ...rowWarnings);
      oParsedRows.push({
        rowNumber: rn,
        key: compKey,
        item: built,
        errors: rowErrors,
        warnings: rowWarnings,
      });
    }
  }

  // 3. Join ambiguity + options
  const ambiguity: AmbiguityGroup[] = [];
  const extraIssues: CsvIssue[] = [];

  for (const grp of aItems) {
    const matching = oItems
      .filter((o) => o.ambiguityId === grp.id)
      .sort((a, b) => a.order - b.order);

    if (matching.length < 2) {
      const rn =
        matching.length === 1
          ? oRowNumbers.get(`${grp.id}#${matching[0]!.order}`)
          : aRowNumbers.get(grp.id);
      pushIssue(
        extraIssues,
        matching.length === 1 ? 'ambiguity_options' : 'ambiguity',
        'error',
        `ambiguity group "${grp.id}" has only ${matching.length} option (at least 2 required)`,
        rn,
      );
      continue;
    }

    let contiguousOk = true;
    for (let idx = 0; idx < matching.length; idx += 1) {
      const opt = matching[idx]!;
      const expected = idx + 1;
      if (opt.order !== expected) {
        contiguousOk = false;
        pushIssue(
          extraIssues,
          'ambiguity_options',
          'error',
          `ambiguity "${grp.id}" option order expected ${expected}, got ${opt.order}`,
          oRowNumbers.get(`${grp.id}#${opt.order}`),
          'order',
        );
        break;
      }
    }

    if (contiguousOk) {
      const candidate: AmbiguityGroup = {
        id: grp.id,
        terms: grp.terms,
        options: matching.map((m) => m.option),
      };
      const zodRes = AmbiguityGroupSchema.safeParse(candidate);
      if (!zodRes.success) {
        for (const zErr of zodRes.error.issues) {
          pushIssue(
            extraIssues,
            'ambiguity',
            'error',
            `${zErr.path.join('.')}: ${zErr.message}`,
            aRowNumbers.get(grp.id),
          );
        }
      } else {
        ambiguity.push(zodRes.data);
      }
    }
  }

  return {
    ambiguity,
    ambiguityFile: {
      fileType: 'ambiguity',
      items: aItems,
      rowNumbers: aRowNumbers,
      parsedRows: aParsedRows,
      fileErrors: aHdr.fileErrors,
      issues: [...aIssues, ...extraIssues.filter((i) => i.fileType === 'ambiguity')],
    },
    optionsFile: {
      fileType: 'ambiguity_options',
      items: oItems,
      rowNumbers: oRowNumbers,
      parsedRows: oParsedRows,
      fileErrors: oHdr.fileErrors,
      issues: [...oIssues, ...extraIssues.filter((i) => i.fileType === 'ambiguity_options')],
    },
    issues: [...aIssues, ...oIssues, ...extraIssues],
  };
}

export function mapNoticesCsv(
  rawText: string,
  options: CsvImportOptions & { filename?: string; invalidUtf8?: boolean } = {},
): CsvMappedFileResult<Notice> {
  const fileType: CsvFileType = 'notices';
  const enabledLanguages = getEnabledLangs(options.enabledLanguages);
  const timeZone = options.timeZone ?? 'Asia/Kolkata';
  const parsed = parseCsvText(rawText, {
    filename: options.filename ?? 'notices.csv',
    invalidUtf8: options.invalidUtf8,
  });
  const { fileErrors, issues, ignoredCols } = validateHeaderAndColumns(
    fileType,
    parsed,
    enabledLanguages,
  );

  const items: Notice[] = [];
  const rowNumbers = new Map<string, number>();
  const seenIds = new Map<string, number>();
  const parsedRows: CsvMappedFileResult<Notice>['parsedRows'] = [];

  if (fileErrors.length > 0) {
    return { fileType, items, rowNumbers, parsedRows, fileErrors, issues };
  }

  for (const row of parsed.rows) {
    const r = row.values;
    const rn = row.rowNumber;
    const rowErrors: CsvIssue[] = [];
    const rowWarnings: CsvIssue[] = [];

    const id = (r.id ?? '').trim();
    if (!id) {
      pushIssue(rowErrors, fileType, 'error', 'missing required id', rn, 'id');
    } else if (seenIds.has(id)) {
      pushIssue(
        rowErrors,
        fileType,
        'error',
        `duplicate id "${id}" (first seen at row ${seenIds.get(id)})`,
        rn,
        'id',
      );
    } else {
      seenIds.set(id, rn);
      rowNumbers.set(id, rn);
    }

    const text = readL10nFromRow(r, 'text', enabledLanguages, ignoredCols, {
      requiredEnglish: true,
      warnMissingTranslations: true,
      fileType,
      rowNumber: rn,
      rowErrors,
      rowWarnings,
    });

    const startRaw = (r.startAt ?? '').trim();
    const endRaw = (r.endAt ?? '').trim();
    const startIso = localDateTimeToIsoInTimezone(startRaw, timeZone);
    const endIso = localDateTimeToIsoInTimezone(endRaw, timeZone);

    if (!startIso) {
      pushIssue(
        rowErrors,
        fileType,
        'error',
        `invalid startAt "${startRaw}" (must be YYYY-MM-DD HH:mm; format column as Text in Excel)`,
        rn,
        'startAt',
      );
    }
    if (!endIso) {
      pushIssue(
        rowErrors,
        fileType,
        'error',
        `invalid endAt "${endRaw}" (must be YYYY-MM-DD HH:mm; format column as Text in Excel)`,
        rn,
        'endAt',
      );
    }
    if (startIso && endIso && Date.parse(endIso) <= Date.parse(startIso)) {
      pushIssue(
        rowErrors,
        fileType,
        'error',
        `endAt ("${endRaw}") must be after startAt ("${startRaw}")`,
        rn,
        'endAt',
      );
    }

    const severityRaw = (r.severity ?? '').trim().toLowerCase();
    if (!NoticeSeveritySchema.safeParse(severityRaw).success) {
      pushIssue(
        rowErrors,
        fileType,
        'error',
        `invalid severity "${(r.severity ?? '').trim()}" (expected info or warning)`,
        rn,
        'severity',
      );
    }

    const locationIdRaw = (r.locationId ?? '').trim();
    if (locationIdRaw && !LocationIdSchema.safeParse(locationIdRaw).success) {
      pushIssue(
        rowErrors,
        fileType,
        'error',
        `invalid locationId "${locationIdRaw}"`,
        rn,
        'locationId',
      );
    }

    let built: Notice | null = null;
    if (rowErrors.length === 0 && id && text && startIso && endIso) {
      const candidate: Notice = {
        id,
        text,
        startAt: startIso,
        endAt: endIso,
        severity: severityRaw as Notice['severity'],
        ...(locationIdRaw ? { locationId: locationIdRaw } : {}),
      };
      const zodRes = NoticeSchema.safeParse(candidate);
      if (!zodRes.success) {
        for (const zErr of zodRes.error.issues) {
          pushIssue(rowErrors, fileType, 'error', `${zErr.path.join('.')}: ${zErr.message}`, rn);
        }
      } else {
        built = zodRes.data;
        items.push(built);
      }
    }

    issues.push(...rowErrors, ...rowWarnings);
    parsedRows.push({
      rowNumber: rn,
      key: id,
      item: built,
      errors: rowErrors,
      warnings: rowWarnings,
    });
  }

  return { fileType, items, rowNumbers, parsedRows, fileErrors, issues };
}

export function mapEmergencyCsv(
  rawText: string,
  options: CsvImportOptions & { filename?: string; invalidUtf8?: boolean } = {},
): CsvMappedFileResult<EmergencyContact> {
  const fileType: CsvFileType = 'emergency';
  const enabledLanguages = getEnabledLangs(options.enabledLanguages);
  const parsed = parseCsvText(rawText, {
    filename: options.filename ?? 'emergency.csv',
    invalidUtf8: options.invalidUtf8,
  });
  const { fileErrors, issues, ignoredCols } = validateHeaderAndColumns(
    fileType,
    parsed,
    enabledLanguages,
  );

  const items: EmergencyContact[] = [];
  const rowNumbers = new Map<string, number>();
  const seenIds = new Map<string, number>();
  const parsedRows: CsvMappedFileResult<EmergencyContact>['parsedRows'] = [];

  if (fileErrors.length > 0) {
    return { fileType, items, rowNumbers, parsedRows, fileErrors, issues };
  }

  for (const row of parsed.rows) {
    const r = row.values;
    const rn = row.rowNumber;
    const rowErrors: CsvIssue[] = [];
    const rowWarnings: CsvIssue[] = [];

    const id = (r.id ?? '').trim();
    if (!id) {
      pushIssue(rowErrors, fileType, 'error', 'missing required id', rn, 'id');
    } else if (seenIds.has(id)) {
      pushIssue(
        rowErrors,
        fileType,
        'error',
        `duplicate id "${id}" (first seen at row ${seenIds.get(id)})`,
        rn,
        'id',
      );
    } else {
      seenIds.set(id, rn);
      rowNumbers.set(id, rn);
    }

    const label = readL10nFromRow(r, 'label', enabledLanguages, ignoredCols, {
      requiredEnglish: true,
      warnMissingTranslations: true,
      fileType,
      rowNumber: rn,
      rowErrors,
      rowWarnings,
    });

    const phone = normalizePhoneValue(r.phone ?? '', 'phone', fileType, rn, rowWarnings);
    if (!phone) {
      pushIssue(rowErrors, fileType, 'error', 'missing required phone', rn, 'phone');
    }

    const order = parseIntegerCell(r.order ?? '', 'order', 0, fileType, rn, rowErrors);
    const icon = (r.icon ?? '').trim();
    if (!icon) {
      pushIssue(rowErrors, fileType, 'error', 'missing required icon', rn, 'icon');
    }

    let built: EmergencyContact | null = null;
    if (rowErrors.length === 0 && id && label && phone && order !== null && icon) {
      const candidate: EmergencyContact = { id, label, phone, order, icon };
      const zodRes = EmergencyContactSchema.safeParse(candidate);
      if (!zodRes.success) {
        for (const zErr of zodRes.error.issues) {
          pushIssue(rowErrors, fileType, 'error', `${zErr.path.join('.')}: ${zErr.message}`, rn);
        }
      } else {
        built = zodRes.data;
        items.push(built);
      }
    }

    issues.push(...rowErrors, ...rowWarnings);
    parsedRows.push({
      rowNumber: rn,
      key: id,
      item: built,
      errors: rowErrors,
      warnings: rowWarnings,
    });
  }

  return { fileType, items, rowNumbers, parsedRows, fileErrors, issues };
}

export function mapOverridesCsv(
  rawText: string,
  options: CsvImportOptions & { filename?: string; invalidUtf8?: boolean } = {},
): CsvMappedFileResult<Override> {
  const fileType: CsvFileType = 'overrides';
  const enabledLanguages = getEnabledLangs(options.enabledLanguages);
  const parsed = parseCsvText(rawText, {
    filename: options.filename ?? 'overrides.csv',
    invalidUtf8: options.invalidUtf8,
  });
  const { fileErrors, issues, ignoredCols } = validateHeaderAndColumns(
    fileType,
    parsed,
    enabledLanguages,
  );

  const items: Override[] = [];
  const rowNumbers = new Map<string, number>();
  const seenIds = new Map<string, number>();
  const parsedRows: CsvMappedFileResult<Override>['parsedRows'] = [];

  if (fileErrors.length > 0) {
    return { fileType, items, rowNumbers, parsedRows, fileErrors, issues };
  }

  for (const row of parsed.rows) {
    const r = row.values;
    const rn = row.rowNumber;
    const rowErrors: CsvIssue[] = [];
    const rowWarnings: CsvIssue[] = [];

    const id = (r.id ?? '').trim();
    if (!id) {
      pushIssue(rowErrors, fileType, 'error', 'missing required id', rn, 'id');
    } else if (seenIds.has(id)) {
      pushIssue(
        rowErrors,
        fileType,
        'error',
        `duplicate id "${id}" (first seen at row ${seenIds.get(id)})`,
        rn,
        'id',
      );
    } else {
      seenIds.set(id, rn);
      rowNumbers.set(id, rn);
    }

    const dateStr = (r.date ?? '').trim();
    if (!validateCalendarDate(dateStr)) {
      pushIssue(
        rowErrors,
        fileType,
        'error',
        `invalid date "${dateStr}" (must be YYYY-MM-DD; format column as Text in Excel)`,
        rn,
        'date',
      );
    }

    const scope = (r.scope ?? '').trim();
    if (scope !== 'all' && !LocationIdSchema.safeParse(scope).success) {
      pushIssue(
        rowErrors,
        fileType,
        'error',
        `invalid scope "${scope}" (must be "all" or a valid Location id)`,
        rn,
        'scope',
      );
    }

    const typeRaw = (r.type ?? '').trim().toLowerCase();
    if (typeRaw !== 'closed' && typeRaw !== 'special') {
      pushIssue(
        rowErrors,
        fileType,
        'error',
        `invalid override type "${(r.type ?? '').trim()}" (expected closed or special)`,
        rn,
        'type',
      );
    }

    const hoursRaw = (r.hours ?? '').trim();
    let parsedHours: TimePair[] | undefined;
    if (typeRaw === 'closed') {
      if (hoursRaw.length > 0 && hoursRaw.toLowerCase() !== 'closed') {
        pushIssue(
          rowErrors,
          fileType,
          'error',
          'hours must be empty when override type is "closed"',
          rn,
          'hours',
        );
      }
    } else if (typeRaw === 'special') {
      if (!hoursRaw) {
        pushIssue(
          rowErrors,
          fileType,
          'error',
          'hours is required when override type is "special"',
          rn,
          'hours',
        );
      } else {
        const tRes = parseTimingCell(hoursRaw);
        for (const err of tRes.errors) {
          pushIssue(rowErrors, fileType, 'error', err, rn, 'hours');
        }
        for (const warn of tRes.warnings) {
          pushIssue(rowWarnings, fileType, 'warning', warn, rn, 'hours');
        }
        parsedHours = tRes.intervals;
      }
    }

    const reason = readL10nFromRow(r, 'reason', enabledLanguages, ignoredCols, {
      requiredEnglish: true,
      warnMissingTranslations: true,
      fileType,
      rowNumber: rn,
      rowErrors,
      rowWarnings,
    });

    let built: Override | null = null;
    if (rowErrors.length === 0 && id && reason) {
      const candidate: Override = {
        id,
        date: dateStr,
        scope,
        type: typeRaw as Override['type'],
        ...(parsedHours ? { hours: parsedHours } : {}),
        reason,
      };
      const zodRes = OverrideSchema.safeParse(candidate);
      if (!zodRes.success) {
        for (const zErr of zodRes.error.issues) {
          pushIssue(rowErrors, fileType, 'error', `${zErr.path.join('.')}: ${zErr.message}`, rn);
        }
      } else {
        built = zodRes.data;
        items.push(built);
      }
    }

    issues.push(...rowErrors, ...rowWarnings);
    parsedRows.push({
      rowNumber: rn,
      key: id,
      item: built,
      errors: rowErrors,
      warnings: rowWarnings,
    });
  }

  return { fileType, items, rowNumbers, parsedRows, fileErrors, issues };
}

// ---------- Cross-File Reference & Dataset Mapping ----------

/**
 * Validates cross-file locationId references across a set of mapped entities against
 * `validLocationIds` (typically the union of uploaded locations + existing draft locations).
 */
export function validateCsvCrossReferences(
  data: Partial<DatasetJsonInput>,
  validLocationIds: ReadonlySet<string>,
  rowLookups: {
    locations?: Map<string, number>;
    journeySteps?: Map<string, number>;
    situations?: Map<string, number>;
    ambiguityOptions?: Map<string, number>;
    notices?: Map<string, number>;
    overrides?: Map<string, number>;
    journeys?: readonly Journey[];
    ambiguity?: readonly AmbiguityGroup[];
  } = {},
): CsvIssue[] {
  const errors: CsvIssue[] = [];

  for (const loc of data.locations ?? []) {
    const rn = rowLookups.locations?.get(loc.id);
    for (const nearId of loc.nearbyIds) {
      if (!validLocationIds.has(nearId)) {
        pushIssue(
          errors,
          'locations',
          'error',
          `nearbyId "${nearId}" does not exist in dataset locations`,
          rn,
          'nearbyIds',
        );
      }
    }
  }

  for (const j of data.journeys ?? []) {
    for (const step of j.steps) {
      if (!validLocationIds.has(step.locationId)) {
        const rn = rowLookups.journeySteps?.get(`${j.role}#${step.order}`);
        pushIssue(
          errors,
          'journey_steps',
          'error',
          `locationId "${step.locationId}" does not exist`,
          rn,
          'locationId',
        );
      }
    }
  }

  for (const sit of data.situations ?? []) {
    const rn = rowLookups.situations?.get(sit.id);
    for (const locId of sit.locationIds) {
      if (!validLocationIds.has(locId)) {
        pushIssue(
          errors,
          'situations',
          'error',
          `locationId "${locId}" does not exist`,
          rn,
          'locationIds',
        );
      }
    }
  }

  for (const amb of data.ambiguity ?? []) {
    amb.options.forEach((opt, idx) => {
      if (!validLocationIds.has(opt.locationId)) {
        const rn = rowLookups.ambiguityOptions?.get(`${amb.id}#${idx + 1}`);
        pushIssue(
          errors,
          'ambiguity_options',
          'error',
          `locationId "${opt.locationId}" does not exist`,
          rn,
          'locationId',
        );
      }
    });
  }

  for (const notice of data.notices ?? []) {
    if (notice.locationId && !validLocationIds.has(notice.locationId)) {
      const rn = rowLookups.notices?.get(notice.id);
      pushIssue(
        errors,
        'notices',
        'error',
        `locationId "${notice.locationId}" does not exist`,
        rn,
        'locationId',
      );
    }
  }

  for (const ov of data.overrides ?? []) {
    if (ov.scope !== 'all' && !validLocationIds.has(ov.scope)) {
      const rn = rowLookups.overrides?.get(ov.id);
      pushIssue(
        errors,
        'overrides',
        'error',
        `scope "${ov.scope}" does not exist in dataset locations`,
        rn,
        'scope',
      );
    }
  }

  return errors;
}

export function computeTranslationSummaryWarnings(
  locations: readonly Location[],
  enabledLanguages: readonly LanguageCode[],
): string[] {
  const summaries: string[] = [];
  for (const lang of enabledLanguages) {
    if (lang === 'en') continue;
    const label = LANG_ENGLISH_NAME[lang] ?? lang;
    let missingNames = 0;
    let missingWhere = 0;
    for (const loc of locations) {
      if (loc.deleted) continue;
      if (!loc.name[lang] || loc.name[lang]!.trim().length === 0) missingNames += 1;
      if (!loc.whereText[lang] || loc.whereText[lang]!.trim().length === 0) missingWhere += 1;
    }
    if (missingNames > 0) {
      summaries.push(`${missingNames} locations have no ${label} name`);
    }
    if (missingWhere > 0) {
      summaries.push(`${missingWhere} locations have no ${label} whereText`);
    }
  }
  return summaries;
}

/**
 * Maps a complete bundle of CSV texts (all 9 files) into typed JSON collections + diagnostics.
 */
export function mapDatasetCsvsToRecords(
  csvTexts: Partial<Record<CsvFileType, string>>,
  options: CsvImportOptions = {},
): CsvDatasetParseResult {
  const enabledLanguages = getEnabledLangs(options.enabledLanguages);

  const locRes =
    csvTexts.locations !== undefined ? mapLocationsCsv(csvTexts.locations, options) : undefined;
  const journeyRes =
    csvTexts.journeys !== undefined || csvTexts.journey_steps !== undefined
      ? mapJourneysAndStepsCsv(csvTexts.journeys ?? '', csvTexts.journey_steps ?? '', options)
      : undefined;
  const sitRes =
    csvTexts.situations !== undefined ? mapSituationsCsv(csvTexts.situations, options) : undefined;
  const ambRes =
    csvTexts.ambiguity !== undefined || csvTexts.ambiguity_options !== undefined
      ? mapAmbiguityAndOptionsCsv(
          csvTexts.ambiguity ?? '',
          csvTexts.ambiguity_options ?? '',
          options,
        )
      : undefined;
  const notRes =
    csvTexts.notices !== undefined ? mapNoticesCsv(csvTexts.notices, options) : undefined;
  const emgRes =
    csvTexts.emergency !== undefined ? mapEmergencyCsv(csvTexts.emergency, options) : undefined;
  const ovRes =
    csvTexts.overrides !== undefined ? mapOverridesCsv(csvTexts.overrides, options) : undefined;

  const data = {
    locations: locRes?.items ?? [],
    journeys: journeyRes?.journeys ?? [],
    situations: sitRes?.items ?? [],
    ambiguity: ambRes?.ambiguity ?? [],
    notices: notRes?.items ?? [],
    emergency: emgRes?.items ?? [],
    overrides: ovRes?.items ?? [],
  };

  const validLocationIds = new Set(data.locations.filter((l) => !l.deleted).map((l) => l.id));
  const refErrors =
    data.locations.length > 0
      ? validateCsvCrossReferences(data, validLocationIds, {
          locations: locRes?.rowNumbers,
          journeySteps: journeyRes?.stepsFile.rowNumbers,
          situations: sitRes?.rowNumbers,
          ambiguityOptions: ambRes?.optionsFile.rowNumbers,
          notices: notRes?.rowNumbers,
          overrides: ovRes?.rowNumbers,
        })
      : [];

  const allIssues: CsvIssue[] = [
    ...(locRes?.issues ?? []),
    ...(journeyRes?.issues ?? []),
    ...(sitRes?.issues ?? []),
    ...(ambRes?.issues ?? []),
    ...(notRes?.issues ?? []),
    ...(emgRes?.issues ?? []),
    ...(ovRes?.issues ?? []),
    ...refErrors,
  ];

  return {
    data,
    files: {
      locations: locRes,
      journeys: journeyRes?.journeysFile,
      journey_steps: journeyRes?.stepsFile,
      situations: sitRes,
      ambiguity: ambRes?.ambiguityFile,
      ambiguity_options: ambRes?.optionsFile,
      notices: notRes,
      emergency: emgRes,
      overrides: ovRes,
    },
    errors: allIssues.filter((i) => i.severity === 'error'),
    warnings: allIssues.filter((i) => i.severity === 'warning'),
    summaryWarnings: computeTranslationSummaryWarnings(data.locations, enabledLanguages),
  };
}

// ---------- JSON -> CSV Serializers ----------

function serializeBool(val: boolean): string {
  return val ? 'TRUE' : 'FALSE';
}

function fillL10nCols(
  row: Record<string, string>,
  prefix: string,
  l10n: Partial<Record<LanguageCode, string>> | undefined,
): void {
  for (const lang of SUPPORTED_LANGUAGE_CODES) {
    row[`${prefix}_${lang}`] = l10n?.[lang] ?? '';
  }
}

function fillTermMapCols(
  row: Record<string, string>,
  prefix: string,
  terms: TermMap | undefined,
  includeRoman: boolean,
): void {
  for (const lang of SUPPORTED_LANGUAGE_CODES) {
    row[`${prefix}_${lang}`] = (terms?.[lang] ?? []).join('|');
  }
  if (includeRoman) {
    row[`${prefix}_roman`] = (terms?.roman ?? []).join('|');
  }
}

export function locationsToCsvRows(locations: readonly Location[]): Record<string, string>[] {
  return locations.map((loc) => {
    const row: Record<string, string> = {
      id: loc.id,
      category: loc.category,
      deleted: serializeBool(Boolean(loc.deleted)),
      tags: loc.tags.join('|'),
      open24x7: serializeBool(loc.open24x7),
      nearbyIds: loc.nearbyIds.join('|'),
    };
    fillL10nCols(row, 'name', loc.name);
    fillTermMapCols(row, 'altNames', loc.altNames, true);
    fillL10nCols(row, 'description', loc.description);
    fillL10nCols(row, 'whereText', loc.whereText);

    for (const day of WEEKDAYS) {
      row[`timings_${day}`] = formatTimingCell(loc.timings.weekly[day]);
    }

    for (const lang of SUPPORTED_LANGUAGE_CODES) {
      row[`contacts_label_${lang}`] = loc.contacts.map((c) => c.label[lang] ?? '').join('|');
    }
    row.contacts_phone = loc.contacts.map((c) => c.phone).join('|');

    for (const lang of SUPPORTED_LANGUAGE_CODES) {
      row[`documents_${lang}`] = loc.documents.map((d) => d.label[lang] ?? '').join('|');
    }

    for (const lang of SUPPORTED_LANGUAGE_CODES) {
      if (lang === 'en') continue;
      row[`reviewedBy_${lang}`] = loc.reviewedBy?.[lang] ?? '';
    }

    return row;
  });
}

export function journeysToCsvRows(journeys: readonly Journey[]): {
  journeyRows: Record<string, string>[];
  stepRows: Record<string, string>[];
} {
  const journeyRows: Record<string, string>[] = [];
  const stepRows: Record<string, string>[] = [];

  for (const journey of journeys) {
    const jId = journey.role;
    const jRow: Record<string, string> = {
      id: jId,
      role: journey.role,
    };
    fillL10nCols(jRow, 'title', journey.title);
    journeyRows.push(jRow);

    const sortedSteps = [...journey.steps].sort((a, b) => a.order - b.order);
    for (const step of sortedSteps) {
      const sRow: Record<string, string> = {
        journeyId: jId,
        order: String(step.order),
        locationId: step.locationId,
      };
      fillL10nCols(sRow, 'note', step.note);
      stepRows.push(sRow);
    }
  }

  return { journeyRows, stepRows };
}

export function situationsToCsvRows(situations: readonly Situation[]): Record<string, string>[] {
  return situations.map((sit) => {
    const row: Record<string, string> = {
      id: sit.id,
      isEmergency: serializeBool(sit.isEmergency),
      tags: sit.tags.join('|'),
      locationIds: sit.locationIds.join('|'),
    };
    fillTermMapCols(row, 'phrases', sit.phrases, true);
    return row;
  });
}

export function ambiguityToCsvRows(ambiguity: readonly AmbiguityGroup[]): {
  ambiguityRows: Record<string, string>[];
  optionRows: Record<string, string>[];
} {
  const ambiguityRows: Record<string, string>[] = [];
  const optionRows: Record<string, string>[] = [];

  for (const grp of ambiguity) {
    const aRow: Record<string, string> = { id: grp.id };
    fillTermMapCols(aRow, 'terms', grp.terms, true);
    ambiguityRows.push(aRow);

    grp.options.forEach((opt, idx) => {
      const oRow: Record<string, string> = {
        ambiguityId: grp.id,
        order: String(idx + 1),
        locationId: opt.locationId,
      };
      fillL10nCols(oRow, 'difference', opt.difference);
      optionRows.push(oRow);
    });
  }

  return { ambiguityRows, optionRows };
}

export function noticesToCsvRows(
  notices: readonly Notice[],
  timeZone = 'Asia/Kolkata',
): Record<string, string>[] {
  return notices.map((notice) => {
    const row: Record<string, string> = {
      id: notice.id,
      startAt: isoToLocalDateTimeInTimezone(notice.startAt, timeZone),
      endAt: isoToLocalDateTimeInTimezone(notice.endAt, timeZone),
      severity: notice.severity,
      locationId: notice.locationId ?? '',
    };
    fillL10nCols(row, 'text', notice.text);
    return row;
  });
}

export function emergencyToCsvRows(
  contacts: readonly EmergencyContact[],
): Record<string, string>[] {
  return contacts.map((contact) => {
    const row: Record<string, string> = {
      id: contact.id,
      phone: contact.phone,
      order: String(contact.order),
      icon: contact.icon,
    };
    fillL10nCols(row, 'label', contact.label);
    return row;
  });
}

export function overridesToCsvRows(overrides: readonly Override[]): Record<string, string>[] {
  return overrides.map((ov) => {
    const row: Record<string, string> = {
      id: ov.id,
      date: ov.date,
      scope: ov.scope,
      type: ov.type,
      hours: ov.type === 'special' && ov.hours ? formatTimingCell(ov.hours) : '',
    };
    fillL10nCols(row, 'reason', ov.reason);
    return row;
  });
}

export function serializeDatasetToCsvTexts(
  data: DatasetJsonInput,
  options: { timeZone?: string; includeBom?: boolean } = {},
): SerializedCsvMap {
  const timeZone = options.timeZone ?? 'Asia/Kolkata';
  const serOpts = { includeBom: options.includeBom ?? true };

  const { journeyRows, stepRows } = journeysToCsvRows(data.journeys);
  const { ambiguityRows, optionRows } = ambiguityToCsvRows(data.ambiguity);

  return {
    locations: serializeCsvRows('locations', locationsToCsvRows(data.locations), serOpts),
    journeys: serializeCsvRows('journeys', journeyRows, serOpts),
    journey_steps: serializeCsvRows('journey_steps', stepRows, serOpts),
    situations: serializeCsvRows('situations', situationsToCsvRows(data.situations), serOpts),
    ambiguity: serializeCsvRows('ambiguity', ambiguityRows, serOpts),
    ambiguity_options: serializeCsvRows('ambiguity_options', optionRows, serOpts),
    notices: serializeCsvRows('notices', noticesToCsvRows(data.notices, timeZone), serOpts),
    emergency: serializeCsvRows('emergency', emergencyToCsvRows(data.emergency), serOpts),
    overrides: serializeCsvRows('overrides', overridesToCsvRows(data.overrides), serOpts),
  };
}
