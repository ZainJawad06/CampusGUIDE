import Papa from 'papaparse';

export const MAX_CSV_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_CSV_DATA_ROWS = 5000;

export const UTF8_BOM = '\uFEFF';
export const MOJIBAKE_WARNING =
  'This file does not look like UTF-8. In Excel use Save As > CSV UTF-8';

export interface ParsedCsvData {
  headers: string[];
  rows: Array<{ rowNumber: number; values: Record<string, string> }>;
  hasBom: boolean;
  parseErrors: string[];
  warnings: string[];
}

/**
 * Checks raw text for U+FFFD replacement characters or classic UTF-8-as-Windows-1252 mojibake.
 */
export function hasMojibakeOrInvalidUtf8(text: string): boolean {
  if (text.includes('\uFFFD')) return true;
  // Common UTF-8 multi-byte sequences decoded as Latin-1/Windows-1252 for Indic or punctuation
  // Indic UTF-8 lead bytes (0xE0 0xA4..0xB0) become à¤, à¦, à¨, àª, à¬, à®, à°, à² etc.
  if (/Ã[\x80-\xBF]|Â[\x80-\xBF]|à[¤¥¦§¨©ª«¬­®¯°±²³]/.test(text)) {
    return true;
  }
  return false;
}

/**
 * Validate uploaded browser File size before reading.
 */
export function validateCsvFileSize(sizeBytes: number, filename: string): string | null {
  if (sizeBytes > MAX_CSV_FILE_BYTES) {
    const mb = (sizeBytes / (1024 * 1024)).toFixed(1);
    return `${filename} is ${mb} MB, which exceeds the 5 MB per-file limit.`;
  }
  return null;
}

/**
 * Decodes raw bytes as UTF-8, preserving encoding errors (`fatal: true` check) and BOM detection.
 */
export function decodeCsvBytes(bytes: Uint8Array): {
  text: string;
  hasBom: boolean;
  invalidUtf8: boolean;
} {
  const hasBom =
    bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;

  let invalidUtf8 = false;
  try {
    const strictDecoder = new TextDecoder('utf-8', { fatal: true });
    strictDecoder.decode(bytes);
  } catch {
    invalidUtf8 = true;
  }

  const text = new TextDecoder('utf-8').decode(bytes);
  return {
    text,
    hasBom,
    invalidUtf8: invalidUtf8 || hasMojibakeOrInvalidUtf8(text),
  };
}

/**
 * Parses CSV text using Papa Parse (RFC 4180) and extracts normalized headers and 1-based row numbers
 * (row 1 = header, row 2 = first data row).
 */
export function parseCsvText(
  rawText: string,
  options: { filename?: string; invalidUtf8?: boolean } = {},
): ParsedCsvData {
  const label = options.filename ?? 'CSV file';
  const hasBom = rawText.startsWith(UTF8_BOM);
  const text = hasBom ? rawText.slice(1) : rawText;

  const parseErrors: string[] = [];
  const warnings: string[] = [];

  if (options.invalidUtf8 || hasMojibakeOrInvalidUtf8(text)) {
    parseErrors.push(MOJIBAKE_WARNING);
  }

  if (!hasBom && text.trim().length > 0) {
    warnings.push('file is missing UTF-8 BOM; Indic text may be corrupted if saved in ANSI');
  }

  if (text.trim().length === 0) {
    parseErrors.push(`${label} contains 0 data rows`);
    return { headers: [], rows: [], hasBom, parseErrors, warnings };
  }

  const result = Papa.parse<string[]>(text, {
    header: false,
    skipEmptyLines: 'greedy',
    delimiter: ',',
    quoteChar: '"',
    escapeChar: '"',
  });

  if (result.errors.length > 0) {
    for (const err of result.errors) {
      const rowNum = typeof err.row === 'number' ? err.row + 1 : 1;
      parseErrors.push(`row ${rowNum}: CSV syntax error — ${err.message}`);
    }
  }

  const rawRows = result.data;
  if (rawRows.length === 0) {
    parseErrors.push(`${label} contains 0 data rows`);
    return { headers: [], rows: [], hasBom, parseErrors, warnings };
  }

  const headerRow = (rawRows[0] ?? []).map((cell) => cell.trim());
  const dataRows = rawRows.slice(1);

  if (dataRows.length === 0) {
    parseErrors.push(`${label} contains 0 data rows`);
    return { headers: headerRow, rows: [], hasBom, parseErrors, warnings };
  }

  if (dataRows.length > MAX_CSV_DATA_ROWS) {
    parseErrors.push(
      `${label} has ${dataRows.length} rows, which exceeds the ${MAX_CSV_DATA_ROWS}-row per-file limit.`,
    );
  }

  const rows: ParsedCsvData['rows'] = [];
  for (let idx = 0; idx < dataRows.length; idx += 1) {
    const rawCells = dataRows[idx] ?? [];
    const values: Record<string, string> = {};
    for (let colIdx = 0; colIdx < headerRow.length; colIdx += 1) {
      const key = headerRow[colIdx];
      if (!key) continue;
      values[key] = rawCells[colIdx] ?? '';
    }
    rows.push({
      rowNumber: idx + 2,
      values,
    });
  }

  return {
    headers: headerRow,
    rows,
    hasBom,
    parseErrors,
    warnings,
  };
}
