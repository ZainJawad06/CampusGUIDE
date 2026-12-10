import { USER_ROLES } from '../../data/schemas';
import type {
  AmbiguityGroup,
  DatasetConfig,
  EmergencyContact,
  Journey,
  Location,
  Override,
  Situation,
} from '../../data/types';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '../../i18n/languages';

export type WizardStepId =
  'config' | 'locations' | 'emergency' | 'overrides' | 'journeys' | 'situations';

export interface WizardState {
  skippedSteps: Partial<Record<WizardStepId, boolean>>;
  lastStep?: WizardStepId;
  updatedAt?: string;
  updatedBy?: string;
}

export interface CompletenessInput {
  datasetId: string;
  config: Partial<DatasetConfig> | null;
  locations: readonly Location[];
  emergency: readonly EmergencyContact[];
  overrides: readonly Override[];
  journeys: readonly Journey[];
  situations: readonly Situation[];
  ambiguity?: readonly AmbiguityGroup[];
  skippedSteps?: Partial<Record<WizardStepId, boolean>>;
}

export type CompletenessStepStatus = 'complete' | 'in_progress' | 'incomplete' | 'skipped';

export interface CompletenessStepResult {
  id: WizardStepId;
  label: string;
  skippable: boolean;
  status: CompletenessStepStatus;
  weight: number;
  earnedWeight: number;
}

export interface CompletenessIssue {
  severity: 'error' | 'warning';
  stepId: WizardStepId;
  message: string;
  link: string;
  count: number;
}

export interface CompletenessResult {
  percent: number;
  steps: CompletenessStepResult[];
  issues: CompletenessIssue[];
}

export const WIZARD_STEP_WEIGHTS: Record<WizardStepId, number> = {
  config: 20,
  locations: 30,
  emergency: 15,
  overrides: 10,
  journeys: 15,
  situations: 10,
};

const LANG_LABELS: Record<LanguageCode, string> = Object.fromEntries(
  SUPPORTED_LANGUAGES.map((l) => [l.code, l.englishLabel]),
) as Record<LanguageCode, string>;

function hasLocationTimings(loc: Location): boolean {
  if (loc.open24x7) return true;
  const weekly = loc.timings?.weekly;
  if (!weekly) return false;
  return Object.values(weekly).some(
    (intervals) => Array.isArray(intervals) && intervals.length > 0,
  );
}

function isRealQrBaseUrl(url: string | undefined): boolean {
  if (!url || !url.trim()) return false;
  return !url.trim().toLowerCase().startsWith('https://example.invalid');
}

export function computeCompleteness(input: CompletenessInput): CompletenessResult {
  const { datasetId, config, locations, emergency, overrides, journeys, situations } = input;
  const skipped = input.skippedSteps ?? {};
  const enabledLangs: readonly LanguageCode[] = config?.languages?.length
    ? config.languages
    : ['en'];

  const issues: CompletenessIssue[] = [];
  const steps: CompletenessStepResult[] = [];

  // 1. Config & supervisor details (weight 20)
  const hasCampusName = Boolean(config?.name?.en?.trim());
  const hasSupName = Boolean(config?.supervisor?.name?.trim());
  const hasSupEmail = Boolean(config?.supervisor?.email?.trim());
  const hasSupPhone = Boolean(config?.supervisor?.phone?.trim());
  const hasDefaultLang = Boolean(
    config?.defaultLanguage && enabledLangs.includes(config.defaultLanguage),
  );
  const hasQrDomain = isRealQrBaseUrl(config?.qrBaseUrl);

  const configChecks = [
    hasCampusName,
    hasSupName,
    hasSupEmail,
    hasSupPhone,
    hasDefaultLang,
    hasQrDomain,
  ];
  const configPassedCount = configChecks.filter(Boolean).length;

  if (!hasCampusName || !hasSupName || !hasSupEmail || !hasSupPhone || !hasDefaultLang) {
    issues.push({
      severity: 'error',
      stepId: 'config',
      message: 'College and supervisor details are incomplete',
      link: `/admin/d/${datasetId}/settings`,
      count: 1,
    });
  }
  if (!hasQrDomain) {
    issues.push({
      severity: 'error',
      stepId: 'config',
      message: 'qrBaseUrl is still placeholder https://example.invalid',
      link: `/admin/d/${datasetId}/settings`,
      count: 1,
    });
  }

  let configStatus: CompletenessStepStatus = 'incomplete';
  let configEarned = 0;
  if (configPassedCount === configChecks.length) {
    configStatus = 'complete';
    configEarned = WIZARD_STEP_WEIGHTS.config;
  } else if (configPassedCount > 0) {
    configStatus = 'in_progress';
    configEarned = Math.min(
      WIZARD_STEP_WEIGHTS.config - 1,
      Math.round((configPassedCount / configChecks.length) * (WIZARD_STEP_WEIGHTS.config - 2)),
    );
  }
  steps.push({
    id: 'config',
    label: 'College & Supervisor Details',
    skippable: false,
    status: configStatus,
    weight: WIZARD_STEP_WEIGHTS.config,
    earnedWeight: configEarned,
  });

  // 2. Locations (weight 30)
  const activeLocations = locations.filter((l) => !l.deleted);
  let locStatus: CompletenessStepStatus = 'incomplete';
  let locEarned = 0;

  if (activeLocations.length === 0) {
    issues.push({
      severity: 'error',
      stepId: 'locations',
      message: 'No locations added yet (at least 1 required)',
      link: `/admin/d/${datasetId}/locations`,
      count: 1,
    });
  } else {
    for (const lang of enabledLangs) {
      if (lang === 'en') continue;
      const langName = LANG_LABELS[lang] ?? lang;
      const missingNameCount = activeLocations.filter((l) => !l.name?.[lang]?.trim()).length;
      if (missingNameCount > 0) {
        issues.push({
          severity: 'warning',
          stepId: 'locations',
          message: `${missingNameCount} locations have no ${langName} name`,
          link: `/admin/d/${datasetId}/locations?filter=missing-name-${lang}`,
          count: missingNameCount,
        });
      }
      const missingWhereCount = activeLocations.filter((l) => !l.whereText?.[lang]?.trim()).length;
      if (missingWhereCount > 0) {
        issues.push({
          severity: 'warning',
          stepId: 'locations',
          message: `${missingWhereCount} locations have no ${langName} whereText`,
          link: `/admin/d/${datasetId}/locations?filter=missing-where-${lang}`,
          count: missingWhereCount,
        });
      }
    }

    const missingTimingsCount = activeLocations.filter((l) => !hasLocationTimings(l)).length;
    if (missingTimingsCount > 0) {
      issues.push({
        severity: 'warning',
        stepId: 'locations',
        message: `${missingTimingsCount} locations have no timings`,
        link: `/admin/d/${datasetId}/locations?filter=missing-timings`,
        count: missingTimingsCount,
      });
    }

    const completeLocationsCount = activeLocations.filter((l) => {
      const hasAllLangs = enabledLangs.every(
        (lang) => Boolean(l.name?.[lang]?.trim()) && Boolean(l.whereText?.[lang]?.trim()),
      );
      return hasAllLangs && hasLocationTimings(l);
    }).length;

    if (completeLocationsCount === activeLocations.length) {
      locStatus = 'complete';
      locEarned = WIZARD_STEP_WEIGHTS.locations;
    } else {
      locStatus = 'in_progress';
      locEarned = Math.min(
        WIZARD_STEP_WEIGHTS.locations - 1,
        Math.max(
          5,
          Math.round(
            (completeLocationsCount / activeLocations.length) * (WIZARD_STEP_WEIGHTS.locations - 4),
          ),
        ),
      );
    }
  }
  steps.push({
    id: 'locations',
    label: 'Campus Locations',
    skippable: false,
    status: locStatus,
    weight: WIZARD_STEP_WEIGHTS.locations,
    earnedWeight: locEarned,
  });

  // 3. Emergency contacts (weight 15)
  const validEmergency = emergency.filter(
    (e) => Boolean(e.phone?.trim()) && Boolean(e.label?.en?.trim()),
  );
  let emgStatus: CompletenessStepStatus = 'incomplete';
  let emgEarned = 0;

  if (validEmergency.length === 0) {
    issues.push({
      severity: 'error',
      stepId: 'emergency',
      message: 'No emergency contacts with phone added',
      link: `/admin/d/${datasetId}/emergency`,
      count: 1,
    });
  } else {
    emgStatus = 'complete';
    emgEarned = WIZARD_STEP_WEIGHTS.emergency;
  }
  steps.push({
    id: 'emergency',
    label: 'Emergency Contacts',
    skippable: false,
    status: emgStatus,
    weight: WIZARD_STEP_WEIGHTS.emergency,
    earnedWeight: emgEarned,
  });

  // 4. Overrides: holidays & exam days (weight 10, skippable)
  let ovStatus: CompletenessStepStatus = 'incomplete';
  let ovEarned = 0;
  if (skipped.overrides) {
    ovStatus = 'skipped';
    ovEarned = WIZARD_STEP_WEIGHTS.overrides;
  } else if (overrides.length >= 1) {
    ovStatus = 'complete';
    ovEarned = WIZARD_STEP_WEIGHTS.overrides;
  } else {
    issues.push({
      severity: 'warning',
      stepId: 'overrides',
      message: 'No holidays or exam day overrides added (add or mark not applicable)',
      link: `/admin/d/${datasetId}/overrides`,
      count: 1,
    });
  }
  steps.push({
    id: 'overrides',
    label: 'Holidays & Exam Days',
    skippable: true,
    status: ovStatus,
    weight: WIZARD_STEP_WEIGHTS.overrides,
    earnedWeight: ovEarned,
  });

  // 5. First-day checklists (weight 15, skippable)
  let jStatus: CompletenessStepStatus = 'incomplete';
  let jEarned = 0;
  if (skipped.journeys) {
    jStatus = 'skipped';
    jEarned = WIZARD_STEP_WEIGHTS.journeys;
  } else {
    let coveredRoles = 0;
    for (const role of USER_ROLES) {
      const journey = journeys.find((j) => j.role === role);
      if (journey && journey.steps.length >= 1) {
        coveredRoles += 1;
      } else {
        issues.push({
          severity: 'warning',
          stepId: 'journeys',
          message: `Role ${role} has no checklist`,
          link: `/admin/d/${datasetId}/journeys`,
          count: 1,
        });
      }
    }
    if (coveredRoles === USER_ROLES.length) {
      jStatus = 'complete';
      jEarned = WIZARD_STEP_WEIGHTS.journeys;
    } else if (coveredRoles > 0) {
      jStatus = 'in_progress';
      jEarned = Math.floor((coveredRoles / USER_ROLES.length) * WIZARD_STEP_WEIGHTS.journeys);
    }
  }
  steps.push({
    id: 'journeys',
    label: 'First-Day Checklists',
    skippable: true,
    status: jStatus,
    weight: WIZARD_STEP_WEIGHTS.journeys,
    earnedWeight: jEarned,
  });

  // 6. Situations & ambiguity (weight 10, skippable)
  let sitStatus: CompletenessStepStatus = 'incomplete';
  let sitEarned = 0;
  if (skipped.situations) {
    sitStatus = 'skipped';
    sitEarned = WIZARD_STEP_WEIGHTS.situations;
  } else if (situations.length >= 1) {
    sitStatus = 'complete';
    sitEarned = WIZARD_STEP_WEIGHTS.situations;
  } else {
    issues.push({
      severity: 'warning',
      stepId: 'situations',
      message: 'No situations added (add or mark not applicable)',
      link: `/admin/d/${datasetId}/situations`,
      count: 1,
    });
  }
  steps.push({
    id: 'situations',
    label: 'Situations & Ambiguous Words',
    skippable: true,
    status: sitStatus,
    weight: WIZARD_STEP_WEIGHTS.situations,
    earnedWeight: sitEarned,
  });

  const percent = Math.min(
    100,
    steps.reduce((sum, step) => sum + step.earnedWeight, 0),
  );

  return { percent, steps, issues };
}
