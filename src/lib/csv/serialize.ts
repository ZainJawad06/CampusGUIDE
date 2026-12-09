import Papa from 'papaparse';
import { CSV_FILE_SPECS, type CsvFileType, CSV_FILE_TYPES } from './columns';
import { UTF8_BOM } from './parse';

export interface SerializeCsvOptions {
  /** Include UTF-8 BOM prefix (`\uFEFF`) for Excel compatibility. Default: true. */
  includeBom?: boolean;
}

/**
 * Serializes row dictionaries into RFC 4180 CSV with CRLF line endings,
 * fixed template column ordering, and optional UTF-8 BOM.
 */
export function serializeCsvRows(
  fileType: CsvFileType,
  rows: readonly Record<string, string>[],
  options: SerializeCsvOptions = {},
): string {
  const spec = CSV_FILE_SPECS[fileType];
  const columns = [...spec.columns];
  const data = rows.map((row) => columns.map((col) => row[col] ?? ''));

  const body = Papa.unparse(
    {
      fields: columns,
      data,
    },
    {
      quotes: false,
      quoteChar: '"',
      escapeChar: '"',
      delimiter: ',',
      header: true,
      newline: '\r\n',
    },
  );

  const includeBom = options.includeBom ?? true;
  const prefix = includeBom ? UTF8_BOM : '';
  return `${prefix}${body}\r\n`;
}

export type SerializedCsvMap = Record<CsvFileType, string>;

export function emptySerializedCsvMap(): SerializedCsvMap {
  const out = {} as SerializedCsvMap;
  for (const ft of CSV_FILE_TYPES) {
    out[ft] = serializeCsvRows(ft, []);
  }
  return out;
}
