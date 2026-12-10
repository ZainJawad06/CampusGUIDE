import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import {
  AmbiguityGroupSchema,
  DatasetConfigSchema,
  DatasetIndexEntrySchema,
  EmergencyContactSchema,
  JourneySchema,
  LocationSchema,
  NoticeSchema,
  OverrideSchema,
  SituationSchema,
  missingLanguages,
} from '../src/data/schemas';
import { isSupportedLanguage, type LanguageCode } from '../src/i18n/languages';

export interface FileValidationReport {
  file: string;
  ok: boolean;
  errors: string[];
}

export interface LanguageCoverage {
  lang: LanguageCode;
  coveredItems: number;
  totalItems: number;
  percent: number;
}

export interface DatasetValidationReport {
  datasetId: string;
  ok: boolean;
  files: FileValidationReport[];
  crossRefErrors: string[];
  coverage: LanguageCoverage[];
}

export interface ValidationSummary {
  ok: boolean;
  strict: boolean;
  indexErrors: string[];
  datasets: DatasetValidationReport[];
}

export interface ValidateDataOptions {
  strict?: boolean;
}

export function isPlaceholderPhone(phone: string): boolean {
  const trimmed = phone.trim();
  if (!trimmed) return true;
  if (/TODO-VERIFY|XXXXX|UNVERIFIED/i.test(trimmed)) return true;
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 7) return true;
  if (/00000/.test(digits)) return true;
  return false;
}

export function isPlaceholderQrUrl(url: string): boolean {
  const lower = url.trim().toLowerCase();
  if (!lower) return true;
  return (
    lower.includes('example.invalid') ||
    lower.includes('example.com') ||
    lower.includes('localhost') ||
    lower.includes('127.0.0.1')
  );
}

function collectTodoVerifyHits(
  node: unknown,
  currentPath: string,
  hits: Array<{ path: string; value: string }>,
): void {
  if (typeof node === 'string') {
    if (node.includes('TODO-VERIFY')) {
      hits.push({ path: currentPath, value: node });
    }
    return;
  }
  if (Array.isArray(node)) {
    node.forEach((item, idx) => collectTodoVerifyHits(item, `${currentPath}[${idx}]`, hits));
    return;
  }
  if (typeof node === 'object' && node !== null) {
    for (const [k, v] of Object.entries(node)) {
      collectTodoVerifyHits(v, `${currentPath}.${k}`, hits);
    }
  }
}

async function readJsonFile(
  filePath: string,
): Promise<{ ok: true; data: unknown } | { ok: false; error: string }> {
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    return { ok: true, data: JSON.parse(raw) as unknown };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function formatZodError(err: z.ZodError): string[] {
  return err.issues.map((issue) => {
    const loc = issue.path.length > 0 ? issue.path.join('.') : '<root>';
    return `${loc}: ${issue.message}`;
  });
}

function collectDisallowedLanguageKeys(
  node: unknown,
  enabledLanguages: readonly LanguageCode[],
  currentPath: string,
  errors: string[],
): void {
  if (Array.isArray(node)) {
    node.forEach((item, idx) =>
      collectDisallowedLanguageKeys(item, enabledLanguages, `${currentPath}[${idx}]`, errors),
    );
    return;
  }

  if (typeof node !== 'object' || node === null) return;

  const record = node as Record<string, unknown>;
  const keys = Object.keys(record);

  // Detect L10n objects (contain "en" as string and only supported language keys)
  if (typeof record.en === 'string' && keys.every((k) => isSupportedLanguage(k))) {
    for (const key of keys) {
      if (!enabledLanguages.includes(key as LanguageCode)) {
        errors.push(`${currentPath}.${key}: language "${key}" is not enabled in dataset config`);
      }
    }
    return;
  }

  // Detect TermMap objects (altNames / phrases / terms) and reviewedBy
  if (
    currentPath.endsWith('.altNames') ||
    currentPath.endsWith('.phrases') ||
    currentPath.endsWith('.terms') ||
    currentPath.endsWith('.reviewedBy')
  ) {
    for (const key of keys) {
      if (key === 'roman') continue;
      if (isSupportedLanguage(key) && !enabledLanguages.includes(key)) {
        errors.push(`${currentPath}.${key}: language "${key}" is not enabled in dataset config`);
      }
    }
    return;
  }

  for (const [k, v] of Object.entries(record)) {
    collectDisallowedLanguageKeys(v, enabledLanguages, `${currentPath}.${k}`, errors);
  }
}

export async function validateDataDirectory(
  dataRoot: string,
  options: ValidateDataOptions = {},
): Promise<ValidationSummary> {
  const strict = Boolean(options.strict);
  const indexPath = path.join(dataRoot, 'datasets.json');
  const indexErrors: string[] = [];
  const datasets: DatasetValidationReport[] = [];

  const indexRead = await readJsonFile(indexPath);
  if (!indexRead.ok) {
    return {
      ok: false,
      strict,
      indexErrors: [`datasets.json: ${indexRead.error}`],
      datasets: [],
    };
  }

  const indexParsed = z.array(DatasetIndexEntrySchema).safeParse(indexRead.data);
  if (!indexParsed.success) {
    return {
      ok: false,
      strict,
      indexErrors: formatZodError(indexParsed.error).map((e) => `datasets.json -> ${e}`),
      datasets: [],
    };
  }

  const seenDatasetIds = new Set<string>();
  for (const entry of indexParsed.data) {
    if (seenDatasetIds.has(entry.id)) {
      indexErrors.push(`Duplicate dataset id "${entry.id}" in datasets.json`);
    }
    seenDatasetIds.add(entry.id);
  }

  for (const entry of indexParsed.data) {
    const datasetDir = path.join(dataRoot, entry.id);
    const files: FileValidationReport[] = [];
    const crossRefErrors: string[] = [];

    const validateFile = async <T>(filename: string, schema: z.ZodType<T>): Promise<T | null> => {
      const filePath = path.join(datasetDir, filename);
      const readRes = await readJsonFile(filePath);
      if (!readRes.ok) {
        files.push({ file: filename, ok: false, errors: [readRes.error] });
        return null;
      }
      const parsed = schema.safeParse(readRes.data);
      if (!parsed.success) {
        files.push({ file: filename, ok: false, errors: formatZodError(parsed.error) });
        return null;
      }
      files.push({ file: filename, ok: true, errors: [] });
      return parsed.data;
    };

    const config = await validateFile('config.json', DatasetConfigSchema);
    const locations = await validateFile('locations.json', z.array(LocationSchema));
    const journeys = await validateFile('journeys.json', z.array(JourneySchema));
    const situations = await validateFile('situations.json', z.array(SituationSchema));
    const ambiguity = await validateFile('ambiguity.json', z.array(AmbiguityGroupSchema));
    const notices = await validateFile('notices.json', z.array(NoticeSchema));
    const emergency = await validateFile('emergency.json', z.array(EmergencyContactSchema));
    const overrides = await validateFile('overrides.json', z.array(OverrideSchema));

    if (config) {
      if (config.id !== entry.id) {
        crossRefErrors.push(
          `config.json: config.id "${config.id}" does not match datasets.json entry "${entry.id}"`,
        );
      }
      if (config.status !== entry.status) {
        crossRefErrors.push(
          `config.json: status "${config.status}" does not match datasets.json status "${entry.status}"`,
        );
      }
      if (config.isDemo !== entry.isDemo) {
        crossRefErrors.push(
          `config.json: isDemo "${config.isDemo}" does not match datasets.json isDemo "${entry.isDemo}"`,
        );
      }
    }

    const locationIds = new Set<string>();
    if (locations) {
      for (const loc of locations) {
        if (locationIds.has(loc.id)) {
          crossRefErrors.push(`locations.json: duplicate location id "${loc.id}"`);
        }
        locationIds.add(loc.id);
      }

      for (const loc of locations) {
        for (const nearbyId of loc.nearbyIds) {
          if (!locationIds.has(nearbyId)) {
            crossRefErrors.push(
              `locations.json (${loc.id}): nearbyId "${nearbyId}" does not exist in this dataset`,
            );
          }
        }
      }
    }

    if (journeys && locations) {
      for (const journey of journeys) {
        for (const step of journey.steps) {
          if (!locationIds.has(step.locationId)) {
            crossRefErrors.push(
              `journeys.json (${journey.role}): step ${step.order} references unknown locationId "${step.locationId}"`,
            );
          }
        }
      }
    }

    if (situations && locations) {
      for (const sit of situations) {
        for (const locId of sit.locationIds) {
          if (!locationIds.has(locId)) {
            crossRefErrors.push(
              `situations.json (${sit.id}): references unknown locationId "${locId}"`,
            );
          }
        }
      }
    }

    if (ambiguity && locations) {
      for (const group of ambiguity) {
        for (const opt of group.options) {
          if (!locationIds.has(opt.locationId)) {
            crossRefErrors.push(
              `ambiguity.json (${group.id}): option references unknown locationId "${opt.locationId}"`,
            );
          }
        }
      }
    }

    if (notices && locations) {
      for (const notice of notices) {
        if (notice.locationId && !locationIds.has(notice.locationId)) {
          crossRefErrors.push(
            `notices.json (${notice.id}): references unknown locationId "${notice.locationId}"`,
          );
        }
      }
    }

    if (overrides && locations) {
      for (const ovr of overrides) {
        if (ovr.scope !== 'all' && !locationIds.has(ovr.scope)) {
          crossRefErrors.push(
            `overrides.json (${ovr.id}): scope "${ovr.scope}" does not exist in locations.json`,
          );
        }
      }
    }

    if (config) {
      const enabled = config.languages;
      collectDisallowedLanguageKeys(config, enabled, 'config.json', crossRefErrors);
      if (locations)
        collectDisallowedLanguageKeys(locations, enabled, 'locations.json', crossRefErrors);
      if (journeys)
        collectDisallowedLanguageKeys(journeys, enabled, 'journeys.json', crossRefErrors);
      if (situations)
        collectDisallowedLanguageKeys(situations, enabled, 'situations.json', crossRefErrors);
      if (ambiguity)
        collectDisallowedLanguageKeys(ambiguity, enabled, 'ambiguity.json', crossRefErrors);
      if (notices) collectDisallowedLanguageKeys(notices, enabled, 'notices.json', crossRefErrors);
      if (emergency)
        collectDisallowedLanguageKeys(emergency, enabled, 'emergency.json', crossRefErrors);
      if (overrides)
        collectDisallowedLanguageKeys(overrides, enabled, 'overrides.json', crossRefErrors);
    }

    const itemsForCoverage: unknown[] = [
      ...(config ? [config] : []),
      ...(locations ?? []),
      ...(journeys ?? []),
      ...(ambiguity ?? []),
      ...(notices ?? []),
      ...(emergency ?? []),
      ...(overrides ?? []),
    ];

    const coverage: LanguageCoverage[] = (config?.languages ?? ['en']).map((lang) => {
      const totalItems = itemsForCoverage.length;
      const coveredItems = itemsForCoverage.filter(
        (item) => missingLanguages(item, [lang]).length === 0,
      ).length;
      const percent = totalItems === 0 ? 100 : Math.round((coveredItems / totalItems) * 100);
      return { lang, coveredItems, totalItems, percent };
    });

    if (strict) {
      const strictCollections: Array<[string, unknown]> = [
        ['config.json', config],
        ['locations.json', locations],
        ['journeys.json', journeys],
        ['situations.json', situations],
        ['ambiguity.json', ambiguity],
        ['notices.json', notices],
        ['emergency.json', emergency],
        ['overrides.json', overrides],
      ];
      for (const [fileName, payload] of strictCollections) {
        if (!payload) continue;
        const hits: Array<{ path: string; value: string }> = [];
        collectTodoVerifyHits(payload, fileName, hits);
        for (const hit of hits) {
          crossRefErrors.push(`STRICT: ${hit.path} still contains TODO-VERIFY ("${hit.value}")`);
        }
      }

      if (config) {
        if (isPlaceholderPhone(config.supervisor.phone)) {
          crossRefErrors.push(
            `STRICT: config.json supervisor.phone ("${config.supervisor.phone}") is still a placeholder`,
          );
        }
        if (isPlaceholderQrUrl(config.qrBaseUrl)) {
          crossRefErrors.push(
            `STRICT: config.json qrBaseUrl ("${config.qrBaseUrl}") still points to a placeholder/local domain`,
          );
        }
      }

      if (emergency) {
        for (const contact of emergency) {
          if (isPlaceholderPhone(contact.phone)) {
            crossRefErrors.push(
              `STRICT: emergency.json (${contact.id}) phone "${contact.phone}" is still a placeholder`,
            );
          }
          if (/\(demo\)|TODO-VERIFY/i.test(contact.label.en)) {
            crossRefErrors.push(
              `STRICT: emergency.json (${contact.id}) label "${contact.label.en}" is marked as Demo/unverified`,
            );
          }
        }
      }

      if (locations) {
        for (const loc of locations) {
          for (const contact of loc.contacts) {
            if (isPlaceholderPhone(contact.phone)) {
              crossRefErrors.push(
                `STRICT: locations.json (${loc.id}) contact "${contact.label.en}" phone "${contact.phone}" is still a placeholder`,
              );
            }
          }
        }
      }
    }

    const datasetOk = files.every((f) => f.ok) && crossRefErrors.length === 0;
    datasets.push({
      datasetId: entry.id,
      ok: datasetOk,
      files,
      crossRefErrors,
      coverage,
    });
  }

  const ok = indexErrors.length === 0 && datasets.every((d) => d.ok);
  return { ok, strict, indexErrors, datasets };
}

function printReport(summary: ValidationSummary): void {
  if (summary.indexErrors.length > 0) {
    console.error('Index errors:');
    for (const err of summary.indexErrors) {
      console.error(`  ✗ ${err}`);
    }
  }

  for (const ds of summary.datasets) {
    console.log(`\n=== Dataset: ${ds.datasetId} ===`);
    for (const file of ds.files) {
      if (file.ok) {
        console.log(`  ✓ ${file.file}`);
      } else {
        console.error(`  ✗ ${file.file}`);
        for (const err of file.errors) {
          console.error(`      - ${err}`);
        }
      }
    }

    if (ds.crossRefErrors.length > 0) {
      console.error('  Cross-reference & language scope errors:');
      for (const err of ds.crossRefErrors) {
        console.error(`    ✗ ${err}`);
      }
    }

    console.log('  Translation coverage (informational):');
    for (const cov of ds.coverage) {
      console.log(
        `    - ${cov.lang}: ${cov.coveredItems}/${cov.totalItems} items (${cov.percent}%)`,
      );
    }
  }

  console.log(summary.ok ? '\nAll datasets valid.' : '\nValidation failed.');
}

async function main(): Promise<void> {
  const strict = process.argv.includes('--strict');
  const dataRoot = path.resolve(process.cwd(), 'public', 'data');
  const summary = await validateDataDirectory(dataRoot, { strict });
  printReport(summary);
  if (!summary.ok) {
    process.exitCode = 1;
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  void main();
}
