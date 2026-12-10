import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const LOCALES_DIR = path.join(ROOT, 'src', 'i18n', 'locales');
const SRC_DIR = path.join(ROOT, 'src');

const LANGS = ['en', 'kn', 'hi', 'ta', 'te'] as const;

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

function flattenKeys(obj: Record<string, JsonValue>, prefix = ''): Map<string, JsonValue> {
  const result = new Map<string, JsonValue>();
  for (const [key, value] of Object.entries(obj)) {
    const nextKey = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      for (const [k, v] of flattenKeys(value, nextKey)) {
        result.set(k, v);
      }
    } else {
      result.set(nextKey, value);
    }
  }
  return result;
}

function walkSourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkSourceFiles(fullPath));
    } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) {
      files.push(fullPath);
    }
  }
  return files;
}

function isEmptyValue(val: JsonValue | undefined): boolean {
  if (val === undefined || val === null) return true;
  if (typeof val === 'string') return val.trim().length === 0;
  if (Array.isArray(val)) return val.length === 0;
  return false;
}

function main(): void {
  const locales = new Map<string, Map<string, JsonValue>>();
  for (const lang of LANGS) {
    const filePath = path.join(LOCALES_DIR, `${lang}.json`);
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Record<string, JsonValue>;
    locales.set(lang, flattenKeys(raw));
  }

  const enMap = locales.get('en');
  if (!enMap) {
    throw new Error('Missing en.json');
  }

  const errors: string[] = [];

  // 1. Cross-language completeness & extra-key checks
  for (const lang of LANGS) {
    if (lang === 'en') continue;
    const langMap = locales.get(lang)!;
    const missing: string[] = [];
    const empty: string[] = [];
    const extra: string[] = [];

    for (const [key] of enMap) {
      if (!langMap.has(key)) {
        missing.push(key);
      } else if (isEmptyValue(langMap.get(key))) {
        empty.push(key);
      }
    }

    for (const [key] of langMap) {
      if (!enMap.has(key)) {
        extra.push(key);
      }
    }

    if (missing.length > 0) {
      errors.push(`[${lang}] Missing keys (${missing.length}): ${missing.join(', ')}`);
    }
    if (empty.length > 0) {
      errors.push(`[${lang}] Empty keys (${empty.length}): ${empty.join(', ')}`);
    }
    if (extra.length > 0) {
      errors.push(`[${lang}] Extra keys not in en (${extra.length}): ${extra.join(', ')}`);
    }
  }

  // 2. Unused key check across src/**/*.ts(x)
  const sourceText = walkSourceFiles(SRC_DIR)
    .map((file) => fs.readFileSync(file, 'utf8'))
    .join('\n');

  const dynamicPrefixes = new Set<string>();
  const templateRegex = /\b(?:t|ut|utList)\(\s*`([^`$]+)\$\{/g;
  for (const match of sourceText.matchAll(templateRegex)) {
    if (match[1]) {
      dynamicPrefixes.add(match[1]);
    }
  }

  const unused: string[] = [];
  for (const [key] of enMap) {
    const quotedSingle = `'${key}'`;
    const quotedDouble = `"${key}"`;
    if (sourceText.includes(quotedSingle) || sourceText.includes(quotedDouble)) {
      continue;
    }
    const matchesDynamic = [...dynamicPrefixes].some((prefix) => key.startsWith(prefix));
    if (matchesDynamic) {
      continue;
    }
    unused.push(key);
  }

  if (unused.length > 0) {
    errors.push(`[en] Unused keys (${unused.length}): ${unused.join(', ')}`);
  }

  if (errors.length > 0) {
    console.error('i18n check failed:');
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `i18n check passed: ${enMap.size} keys verified across ${LANGS.join(', ')} (0 missing, 0 unused).`,
  );
}

main();
