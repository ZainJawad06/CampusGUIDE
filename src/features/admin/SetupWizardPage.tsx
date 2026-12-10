import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { createFirestoreAdminService } from '../../data/firestoreAdminService';
import {
  AmbiguityGroupSchema,
  DatasetConfigSchema,
  EmergencyContactSchema,
  JourneySchema,
  LOCATION_CATEGORIES,
  LocationIdSchema,
  LocationSchema,
  OverrideSchema,
  SituationSchema,
  USER_ROLES,
} from '../../data/schemas';
import type {
  AmbiguityGroup,
  DatasetConfig,
  EmergencyContact,
  Journey,
  Location,
  Override,
  Situation,
  UserRole,
} from '../../data/types';
import type { LanguageCode } from '../../i18n/languages';
import {
  computeCompleteness,
  type WizardState,
  type WizardStepId,
} from '../../lib/completeness/computeCompleteness';
import { formatTimingCell, parseTimingCell } from '../../lib/csv/timingGrammar';
import { getFirebaseDb } from '../../lib/firebase/client';
import { loadFreshPublishPreview } from '../../lib/publish';
import { useAdminContext } from './AdminContext';
import { ContactsEditor } from './editors/components/ContactsEditor';
import { DocumentsEditor } from './editors/components/DocumentsEditor';
import { IdPicker } from './editors/components/IdPicker';
import { L10nField } from './editors/components/L10nField';
import { ListField } from './editors/components/ListField';
import { TermMapField } from './editors/components/TermMapField';
import { TimingsEditor } from './editors/components/TimingsEditor';

const WIZARD_STEPS: Array<{ id: WizardStepId; title: string; skippable: boolean }> = [
  { id: 'config', title: '1. College & Supervisor', skippable: false },
  { id: 'locations', title: '2. Locations', skippable: false },
  { id: 'emergency', title: '3. Emergency Contacts', skippable: false },
  { id: 'overrides', title: '4. Holidays & Exam Days', skippable: true },
  { id: 'journeys', title: '5. First-Day Checklists', skippable: true },
  { id: 'situations', title: '6. Situations & Ambiguous Words', skippable: true },
];

function makeBlankLocation(): Location {
  return {
    id: '',
    category: 'academic',
    name: { en: '' },
    altNames: {},
    whereText: { en: '' },
    tags: [],
    timings: { weekly: { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] } },
    open24x7: false,
    contacts: [],
    documents: [],
    nearbyIds: [],
    reviewedBy: {},
    updatedAt: new Date().toISOString(),
    deleted: false,
  };
}

function getLocationChipStatus(
  loc: Location,
  languages: readonly LanguageCode[],
): { label: 'complete' | 'needs translation' | 'needs timings'; cls: string } {
  const missingTrans = languages.some((l) => !loc.name?.[l]?.trim() || !loc.whereText?.[l]?.trim());
  const hasTimings =
    loc.open24x7 ||
    Object.values(loc.timings?.weekly ?? {}).some((arr) => Array.isArray(arr) && arr.length > 0);
  if (missingTrans) {
    return { label: 'needs translation', cls: 'bg-amber-100 text-amber-900 border-amber-300' };
  }
  if (!hasTimings) {
    return { label: 'needs timings', cls: 'bg-amber-100 text-amber-900 border-amber-300' };
  }
  return { label: 'complete', cls: 'bg-green-100 text-green-900 border-green-300' };
}

export function SetupWizardPage() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { admin, isFirebaseEnabled } = useAdminContext();
  const isOwner = admin?.isPlatformOwner === true;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [config, setConfig] = useState<DatasetConfig | null>(null);
  const [locations, setLocations] = useState<Location[]>([]);
  const [emergency, setEmergency] = useState<EmergencyContact[]>([]);
  const [overrides, setOverrides] = useState<Override[]>([]);
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [situations, setSituations] = useState<Situation[]>([]);
  const [ambiguity, setAmbiguity] = useState<AmbiguityGroup[]>([]);
  const [wizardState, setWizardState] = useState<WizardState>({ skippedSteps: {} });
  const [activeStep, setActiveStep] = useState<WizardStepId>('config');

  // Step 2: Location card state
  const [locIndex, setLocIndex] = useState<number>(0);
  const [isCreatingLoc, setIsCreatingLoc] = useState<boolean>(false);
  const [editingLoc, setEditingLoc] = useState<Location>(makeBlankLocation);

  // Step 3: Emergency form
  const [editingEmg, setEditingEmg] = useState<EmergencyContact>({
    id: 'EMG-SECURITY',
    label: { en: '' },
    phone: '',
    order: 1,
    icon: 'shield',
  });

  // Step 4: Override form
  const [editingOv, setEditingOv] = useState<Override>({
    id: '',
    date: '',
    scope: 'all',
    type: 'closed',
    reason: { en: '' },
  });
  const [ovHoursText, setOvHoursText] = useState('');

  // Step 5: Journey role
  const [selectedRole, setSelectedRole] = useState<UserRole>('student');
  const [editingJourney, setEditingJourney] = useState<Journey>({
    role: 'student',
    title: { en: 'New Student Checklist' },
    steps: [{ order: 1, locationId: '' }],
  });

  // Step 6: Situation & Ambiguity quick cards
  const [editingSit, setEditingSit] = useState<Situation>({
    id: '',
    phrases: { en: [] },
    tags: [],
    locationIds: [],
    isEmergency: false,
  });
  const [editingAmb, setEditingAmb] = useState<AmbiguityGroup>({
    id: '',
    terms: { en: [] },
    options: [
      { locationId: '', difference: { en: '' } },
      { locationId: '', difference: { en: '' } },
    ],
  });

  const syncRoleForm = useCallback(
    (role: UserRole, currentJourneys: readonly Journey[], firstLocId: string) => {
      const found = currentJourneys.find((j) => j.role === role);
      if (found) {
        setEditingJourney(structuredClone(found));
      } else {
        setEditingJourney({
          role,
          title: { en: `${role[0]!.toUpperCase()}${role.slice(1)} Checklist` },
          steps: [{ order: 1, locationId: firstLocId }],
        });
      }
    },
    [],
  );

  const loadAll = useCallback(
    async (opts?: {
      preserveSelection?: boolean;
      locationId?: string;
      role?: UserRole;
    }): Promise<Location[]> => {
      if (!isFirebaseEnabled || !datasetId) return [];
      const svc = createFirestoreAdminService();
      const [preview, wState] = await Promise.all([
        loadFreshPublishPreview(getFirebaseDb(), datasetId),
        svc.getWizardState(datasetId),
      ]);
      setConfig(preview.draftConfig);
      const locs = preview.collected.active.locations;
      setLocations(locs);
      setEmergency(preview.collected.active.emergency);
      setOverrides(preview.collected.active.overrides);
      setJourneys(preview.collected.active.journeys);
      setSituations(preview.collected.active.situations);
      setAmbiguity(preview.collected.active.ambiguity);
      setWizardState(wState);

      if (!opts?.preserveSelection && wState.lastStep) {
        setActiveStep(wState.lastStep);
      }

      if (opts?.preserveSelection) {
        if (opts.locationId) {
          const foundIdx = locs.findIndex((l) => l.id === opts.locationId);
          if (foundIdx >= 0) {
            setLocIndex(foundIdx);
            setIsCreatingLoc(false);
            setEditingLoc(structuredClone(locs[foundIdx]!));
          }
        }
      } else if (locs.length > 0) {
        setLocIndex(0);
        setIsCreatingLoc(false);
        setEditingLoc(structuredClone(locs[0]!));
      } else {
        setIsCreatingLoc(true);
        setEditingLoc(makeBlankLocation());
      }

      const targetRole = opts?.preserveSelection ? (opts.role ?? selectedRole) : 'student';
      syncRoleForm(targetRole, preview.collected.active.journeys, locs[0]?.id ?? '');
      return locs;
    },
    [datasetId, isFirebaseEnabled, selectedRole, syncRoleForm],
  );

  useEffect(() => {
    if (!isFirebaseEnabled || !datasetId) return;
    let active = true;
    const svc = createFirestoreAdminService();
    Promise.all([
      loadFreshPublishPreview(getFirebaseDb(), datasetId),
      svc.getWizardState(datasetId),
    ])
      .then(([preview, wState]) => {
        if (!active) return;
        setConfig(preview.draftConfig);
        const locs = preview.collected.active.locations;
        setLocations(locs);
        setEmergency(preview.collected.active.emergency);
        setOverrides(preview.collected.active.overrides);
        setJourneys(preview.collected.active.journeys);
        setSituations(preview.collected.active.situations);
        setAmbiguity(preview.collected.active.ambiguity);
        setWizardState(wState);
        if (wState.lastStep) setActiveStep(wState.lastStep);
        if (locs.length > 0) {
          setLocIndex(0);
          setIsCreatingLoc(false);
          setEditingLoc(structuredClone(locs[0]!));
        } else {
          setIsCreatingLoc(true);
          setEditingLoc(makeBlankLocation());
        }
        syncRoleForm('student', preview.collected.active.journeys, locs[0]?.id ?? '');
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load wizard data.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [datasetId, isFirebaseEnabled, syncRoleForm]);

  const completeness = useMemo(
    () =>
      computeCompleteness({
        datasetId,
        config,
        locations,
        emergency,
        overrides,
        journeys,
        situations,
        ambiguity,
        skippedSteps: wizardState.skippedSteps,
      }),
    [
      datasetId,
      config,
      locations,
      emergency,
      overrides,
      journeys,
      situations,
      ambiguity,
      wizardState,
    ],
  );

  const languages: readonly LanguageCode[] = config?.languages ?? ['en'];

  const goToStep = async (nextStep: WizardStepId) => {
    setActiveStep(nextStep);
    setFormError(null);
    setStatusMsg(null);
    const updated: WizardState = { ...wizardState, lastStep: nextStep };
    setWizardState(updated);
    if (isFirebaseEnabled && admin?.uid) {
      await createFirestoreAdminService()
        .saveWizardState(datasetId, updated, admin.uid)
        .catch(() => undefined);
    }
  };

  const toggleSkipped = async (stepId: WizardStepId, nextVal: boolean) => {
    const prevWizardState = wizardState;
    const updated: WizardState = {
      ...wizardState,
      skippedSteps: { ...wizardState.skippedSteps, [stepId]: nextVal },
      lastStep: activeStep,
    };
    setWizardState(updated);
    if (isFirebaseEnabled && admin?.uid) {
      try {
        await createFirestoreAdminService().saveWizardState(datasetId, updated, admin.uid);
        setStatusMsg(
          nextVal ? `Marked "${stepId}" as not applicable.` : `Re-enabled "${stepId}" requirement.`,
        );
      } catch (err) {
        setWizardState(prevWizardState);
        setFormError(err instanceof Error ? err.message : 'Failed to update wizard step state.');
      }
    }
  };

  // Step 1 save
  const handleSaveConfig = async (goNext: boolean) => {
    if (!config) return;
    setFormError(null);
    setStatusMsg(null);
    const parsed = DatasetConfigSchema.safeParse(config);
    if (!parsed.success) {
      setFormError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
      return;
    }
    setSaving(true);
    try {
      await createFirestoreAdminService().saveDraftConfig(
        datasetId,
        parsed.data,
        admin?.uid ?? 'admin',
      );
      setConfig(parsed.data);
      setStatusMsg('Saved college & supervisor details to drafts.');
      if (goNext) await goToStep('locations');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  // Step 2 save
  const handleSaveLocation = async (mode: 'stay' | 'next' | 'new') => {
    setFormError(null);
    setStatusMsg(null);
    const candidate: Location = {
      ...editingLoc,
      id: editingLoc.id.trim().toUpperCase(),
      updatedAt: new Date().toISOString(),
      deleted: false,
    };
    if (!LocationIdSchema.safeParse(candidate.id).success) {
      setFormError('Location ID must be uppercase letters, numbers, and hyphens (e.g. LIB-MAIN).');
      return;
    }
    if (isCreatingLoc && locations.some((l) => l.id === candidate.id)) {
      setFormError(`Location ID "${candidate.id}" already exists.`);
      return;
    }
    const parsed = LocationSchema.safeParse(candidate);
    if (!parsed.success) {
      setFormError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
      return;
    }
    setSaving(true);
    try {
      await createFirestoreAdminService().saveDraftDoc(
        datasetId,
        'locations',
        parsed.data as unknown as Record<string, unknown>,
        admin?.uid ?? 'admin',
        { forceOverwrite: true },
      );
      const updatedLocs = await loadAll({
        preserveSelection: true,
        locationId: parsed.data.id,
      });
      setStatusMsg(`Saved location "${parsed.data.id}".`);
      if (mode === 'next') {
        const savedIdx = updatedLocs.findIndex((l) => l.id === parsed.data.id);
        const nextIdx = (savedIdx >= 0 ? savedIdx : locIndex) + 1;
        if (nextIdx < updatedLocs.length) {
          setLocIndex(nextIdx);
          setIsCreatingLoc(false);
          setEditingLoc(structuredClone(updatedLocs[nextIdx]!));
        } else {
          setIsCreatingLoc(true);
          setEditingLoc(makeBlankLocation());
        }
      } else if (mode === 'new') {
        setIsCreatingLoc(true);
        setEditingLoc(makeBlankLocation());
      } else {
        setIsCreatingLoc(false);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save location.');
    } finally {
      setSaving(false);
    }
  };

  // Step 3 save emergency
  const handleSaveEmergency = async () => {
    setFormError(null);
    setStatusMsg(null);
    const candidate: EmergencyContact = {
      ...editingEmg,
      id: editingEmg.id.trim().toUpperCase(),
      order: Number(editingEmg.order),
    };
    const parsed = EmergencyContactSchema.safeParse(candidate);
    if (!parsed.success) {
      setFormError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
      return;
    }
    setSaving(true);
    try {
      await createFirestoreAdminService().saveDraftDoc(
        datasetId,
        'emergency',
        { ...(parsed.data as unknown as Record<string, unknown>), deleted: false },
        admin?.uid ?? 'admin',
        { forceOverwrite: true },
      );
      await loadAll({ preserveSelection: true });
      setStatusMsg(`Saved emergency contact "${parsed.data.id}".`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save emergency contact.');
    } finally {
      setSaving(false);
    }
  };

  // Step 4 save override
  const handleSaveOverride = async () => {
    setFormError(null);
    setStatusMsg(null);
    const id = (editingOv.id.trim() || `${editingOv.date}_${editingOv.scope}`).trim();
    let hours: Override['hours'];
    if (editingOv.type === 'special') {
      const parsedT = parseTimingCell(ovHoursText);
      if (parsedT.errors.length > 0 || parsedT.intervals.length === 0) {
        setFormError(parsedT.errors.join('; ') || 'Special hours required (e.g. 09:00-14:00).');
        return;
      }
      hours = parsedT.intervals;
    } else {
      hours = undefined;
    }
    const candidate: Override = {
      ...editingOv,
      id,
      ...(hours ? { hours } : {}),
    };
    const parsed = OverrideSchema.safeParse(candidate);
    if (!parsed.success) {
      setFormError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
      return;
    }
    setSaving(true);
    try {
      await createFirestoreAdminService().saveDraftDoc(
        datasetId,
        'overrides',
        { ...(parsed.data as unknown as Record<string, unknown>), deleted: false },
        admin?.uid ?? 'admin',
        { forceOverwrite: true },
      );
      await loadAll({ preserveSelection: true });
      setStatusMsg(`Saved override "${parsed.data.id}".`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save override.');
    } finally {
      setSaving(false);
    }
  };

  // Step 5 save journey
  const handleSaveJourney = async () => {
    setFormError(null);
    setStatusMsg(null);
    const normalized: Journey = {
      ...editingJourney,
      steps: editingJourney.steps.map((s, idx) => ({ ...s, order: idx + 1 })),
    };
    const parsed = JourneySchema.safeParse(normalized);
    if (!parsed.success) {
      setFormError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
      return;
    }
    setSaving(true);
    try {
      await createFirestoreAdminService().saveDraftDoc(
        datasetId,
        'journeys',
        { ...(parsed.data as unknown as Record<string, unknown>), deleted: false },
        admin?.uid ?? 'admin',
        { forceOverwrite: true },
      );
      await loadAll({ preserveSelection: true, role: parsed.data.role });
      setStatusMsg(`Saved "${parsed.data.role}" checklist.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save checklist.');
    } finally {
      setSaving(false);
    }
  };

  // Step 6 save situation / ambiguity
  const handleSaveSituation = async () => {
    setFormError(null);
    setStatusMsg(null);
    const parsed = SituationSchema.safeParse({
      ...editingSit,
      id: editingSit.id.trim().toUpperCase(),
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
      return;
    }
    setSaving(true);
    try {
      await createFirestoreAdminService().saveDraftDoc(
        datasetId,
        'situations',
        { ...(parsed.data as unknown as Record<string, unknown>), deleted: false },
        admin?.uid ?? 'admin',
        { forceOverwrite: true },
      );
      await loadAll({ preserveSelection: true });
      setStatusMsg(`Saved situation "${parsed.data.id}".`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save situation.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAmbiguity = async () => {
    setFormError(null);
    setStatusMsg(null);
    const parsed = AmbiguityGroupSchema.safeParse({
      ...editingAmb,
      id: editingAmb.id.trim().toUpperCase(),
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
      return;
    }
    setSaving(true);
    try {
      await createFirestoreAdminService().saveDraftDoc(
        datasetId,
        'ambiguity',
        { ...(parsed.data as unknown as Record<string, unknown>), deleted: false },
        admin?.uid ?? 'admin',
        { forceOverwrite: true },
      );
      await loadAll({ preserveSelection: true });
      setStatusMsg(`Saved ambiguity group "${parsed.data.id}".`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save ambiguity group.');
    } finally {
      setSaving(false);
    }
  };

  if (!isFirebaseEnabled) {
    return (
      <section className="space-y-4">
        <h1 className="text-xl font-bold text-text">Setup Wizard — {datasetId}</h1>
        <p className="text-sm text-text-muted">
          Connect Firebase or emulators to run the interactive Setup Wizard against drafts.
        </p>
      </section>
    );
  }

  if (loading) {
    return <p className="text-sm text-text-muted">Loading Setup Wizard…</p>;
  }

  const currentIdx = WIZARD_STEPS.findIndex((s) => s.id === activeStep);
  const currentMeta = WIZARD_STEPS[currentIdx]!;
  const isCurrentSkipped = Boolean(wizardState.skippedSteps[activeStep]);

  return (
    <section aria-labelledby="setup-wizard-title" className="space-y-6">
      {/* Header + Completeness Bar */}
      <div className="rounded border border-border p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 id="setup-wizard-title" className="text-xl font-bold text-text">
              Setup Wizard — {datasetId}
            </h1>
            <p className="text-sm text-text-muted">
              Setup <strong>{completeness.percent}% complete</strong> · Saves go into drafts.
            </p>
          </div>
          <Link
            to={`/admin/d/${datasetId}`}
            className="rounded border border-border px-3 py-1.5 text-xs text-text hover:bg-surface-muted"
          >
            Back to Dashboard
          </Link>
        </div>

        <div
          role="progressbar"
          aria-valuenow={completeness.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2.5 w-full overflow-hidden rounded bg-surface-muted"
        >
          <div
            className="h-full bg-primary transition-all"
            style={{ width: `${completeness.percent}%` }}
          />
        </div>

        {/* Stepper */}
        <nav aria-label="Setup steps" className="flex flex-wrap gap-1.5">
          {WIZARD_STEPS.map((step) => {
            const st = completeness.steps.find((s) => s.id === step.id)?.status ?? 'incomplete';
            const isActive = step.id === activeStep;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => void goToStep(step.id)}
                className={`rounded border px-2.5 py-1.5 text-xs font-medium ${
                  isActive
                    ? 'border-primary bg-primary text-white'
                    : st === 'complete' || st === 'skipped'
                      ? 'border-green-300 bg-green-50 text-green-900'
                      : 'border-border bg-surface text-text hover:bg-surface-muted'
                }`}
              >
                {step.title} ({st.replace('_', ' ')})
              </button>
            );
          })}
        </nav>
      </div>

      {loadError && (
        <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-900">
          {loadError}
        </div>
      )}
      {formError && (
        <div
          role="alert"
          className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-900"
        >
          {formError}
        </div>
      )}
      {statusMsg && (
        <div
          role="status"
          className="rounded border border-green-300 bg-green-50 p-3 text-sm text-green-900"
        >
          {statusMsg}
        </div>
      )}

      {/* Skippable toggle */}
      {currentMeta.skippable && (
        <div className="rounded border border-border bg-surface-muted p-3 text-xs flex items-center justify-between">
          <label className="flex items-center gap-2 font-medium text-text">
            <input
              type="checkbox"
              checked={isCurrentSkipped}
              onChange={(e) => void toggleSkipped(activeStep, e.target.checked)}
            />
            Mark this step as not applicable for {datasetId}
          </label>
          <span className="text-text-muted">Saved to wizard/state</span>
        </div>
      )}

      {/* Step 1: Config */}
      {activeStep === 'config' && config && (
        <div className="rounded border border-border p-4 space-y-4">
          <h2 className="text-base font-bold text-text">
            Step 1: College &amp; Supervisor Details
          </h2>
          {config.qrBaseUrl.includes('example.invalid') && (
            <div className="rounded border border-amber-400 bg-amber-50 p-3 text-xs text-amber-950">
              <code>qrBaseUrl</code> is still placeholder <code>https://example.invalid</code>. Set
              your real Hosting URL before printing QR posters.
            </div>
          )}
          <div className="text-xs text-text-muted">
            Languages: <code>{config.languages.join(', ')}</code> · Timezone:{' '}
            <code>{config.timezone}</code>{' '}
            {!isOwner &&
              '(Read-only for non-owners; ask Platform Owner to edit languages/timezone)'}
          </div>
          <L10nField
            label="Campus / College Name"
            value={config.name}
            onChange={(name) => setConfig({ ...config, name })}
            languages={languages}
            required
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="font-semibold text-text">Supervisor Name</span>
              <input
                type="text"
                value={config.supervisor.name}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    supervisor: { ...config.supervisor, name: e.target.value },
                  })
                }
                className="mt-1 w-full rounded border border-border px-2.5 py-1.5 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-semibold text-text">Supervisor Role</span>
              <input
                type="text"
                value={config.supervisor.role}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    supervisor: { ...config.supervisor, role: e.target.value },
                  })
                }
                className="mt-1 w-full rounded border border-border px-2.5 py-1.5 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-semibold text-text">Supervisor Email</span>
              <input
                type="email"
                value={config.supervisor.email}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    supervisor: { ...config.supervisor, email: e.target.value },
                  })
                }
                className="mt-1 w-full rounded border border-border px-2.5 py-1.5 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-semibold text-text">Supervisor Phone</span>
              <input
                type="text"
                value={config.supervisor.phone}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    supervisor: { ...config.supervisor, phone: e.target.value },
                  })
                }
                className="mt-1 w-full rounded border border-border px-2.5 py-1.5 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-semibold text-text">Default Language</span>
              <select
                value={config.defaultLanguage}
                onChange={(e) =>
                  setConfig({ ...config, defaultLanguage: e.target.value as LanguageCode })
                }
                className="mt-1 w-full rounded border border-border px-2.5 py-1.5 text-sm"
              >
                {config.languages.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs">
              <span className="font-semibold text-text">QR Base URL</span>
              <input
                type="url"
                value={config.qrBaseUrl}
                onChange={(e) => setConfig({ ...config, qrBaseUrl: e.target.value })}
                className="mt-1 w-full rounded border border-border px-2.5 py-1.5 text-sm"
              />
            </label>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveConfig(false)}
              className="rounded border border-border px-3 py-1.5 text-xs font-semibold"
            >
              Save Details
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveConfig(true)}
              className="rounded bg-primary px-4 py-1.5 text-xs font-semibold text-white"
            >
              Save &amp; Next &rarr;
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Locations Card-Style */}
      {activeStep === 'locations' && (
        <div className="rounded border border-border p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-text">
                Step 2: Locations (
                {isCreatingLoc ? 'New Location' : `Location ${locIndex + 1} of ${locations.length}`}
                )
              </h2>
              <p className="text-xs text-text-muted">
                Jump to an existing location or create a new card below.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsCreatingLoc(true);
                setEditingLoc(makeBlankLocation());
              }}
              className="rounded border border-border px-3 py-1.5 text-xs font-semibold"
            >
              + New Location Card
            </button>
          </div>

          {locations.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {locations.map((loc, idx) => {
                const chip = getLocationChipStatus(loc, languages);
                const selected = !isCreatingLoc && idx === locIndex;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => {
                      setIsCreatingLoc(false);
                      setLocIndex(idx);
                      setEditingLoc(structuredClone(loc));
                    }}
                    className={`rounded border px-2 py-1 text-xs ${chip.cls} ${
                      selected ? 'ring-2 ring-primary' : ''
                    }`}
                  >
                    <strong>{loc.id}</strong> · {chip.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="font-semibold text-text">Location ID</span>
              <input
                type="text"
                value={editingLoc.id}
                disabled={!isCreatingLoc}
                onChange={(e) => setEditingLoc({ ...editingLoc, id: e.target.value.toUpperCase() })}
                placeholder="e.g. LIB-MAIN"
                className="mt-1 w-full rounded border border-border px-2.5 py-1.5 text-sm font-mono disabled:bg-surface-muted"
              />
            </label>
            <label className="block text-xs">
              <span className="font-semibold text-text">Category</span>
              <select
                value={editingLoc.category}
                onChange={(e) =>
                  setEditingLoc({
                    ...editingLoc,
                    category: e.target.value as Location['category'],
                  })
                }
                className="mt-1 w-full rounded border border-border px-2.5 py-1.5 text-sm"
              >
                {LOCATION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <L10nField
            label="Location Name"
            value={editingLoc.name}
            onChange={(name) => setEditingLoc({ ...editingLoc, name })}
            languages={languages}
            required
          />
          <L10nField
            label="Where is it? (Landmark / Floor)"
            value={editingLoc.whereText}
            onChange={(whereText) => setEditingLoc({ ...editingLoc, whereText })}
            languages={languages}
            required
          />
          <TimingsEditor
            open24x7={editingLoc.open24x7}
            timings={editingLoc.timings}
            recordKey={editingLoc.id}
            onChange={({ open24x7, timings }) =>
              setEditingLoc({ ...editingLoc, open24x7, timings })
            }
          />
          <ContactsEditor
            contacts={editingLoc.contacts}
            onChange={(contacts) => setEditingLoc({ ...editingLoc, contacts })}
            languages={languages}
          />
          <DocumentsEditor
            documents={editingLoc.documents}
            onChange={(documents) => setEditingLoc({ ...editingLoc, documents })}
            languages={languages}
          />
          <IdPicker
            label="Nearby Locations"
            locations={locations.filter((l) => l.id !== editingLoc.id)}
            value={editingLoc.nearbyIds}
            multiple
            onChange={(next) =>
              setEditingLoc({ ...editingLoc, nearbyIds: Array.isArray(next) ? next : [next] })
            }
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveLocation('stay')}
              className="rounded border border-border px-3 py-1.5 text-xs font-semibold"
            >
              Save &amp; Close / Stay
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveLocation('new')}
              className="rounded border border-border px-3 py-1.5 text-xs font-semibold"
            >
              Save &amp; Add Another
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveLocation('next')}
              className="rounded bg-primary px-4 py-1.5 text-xs font-semibold text-white"
            >
              Save &amp; Next Location
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Emergency Contacts */}
      {activeStep === 'emergency' && (
        <div className="rounded border border-border p-4 space-y-4">
          <h2 className="text-base font-bold text-text">
            Step 3: Emergency Contacts ({emergency.length})
          </h2>
          {emergency.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {emergency.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setEditingEmg(structuredClone(c))}
                  className="rounded border border-border bg-surface-muted px-2.5 py-1 text-xs"
                >
                  {c.id}: {c.label.en} ({c.phone})
                </button>
              ))}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="block text-xs">
              <span className="font-semibold">ID</span>
              <input
                type="text"
                value={editingEmg.id}
                onChange={(e) => setEditingEmg({ ...editingEmg, id: e.target.value.toUpperCase() })}
                className="mt-1 w-full rounded border border-border px-2 py-1.5 text-sm font-mono"
              />
            </label>
            <label className="block text-xs">
              <span className="font-semibold">Phone</span>
              <input
                type="text"
                value={editingEmg.phone}
                onChange={(e) => setEditingEmg({ ...editingEmg, phone: e.target.value })}
                className="mt-1 w-full rounded border border-border px-2 py-1.5 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-semibold">Order</span>
              <input
                type="number"
                value={editingEmg.order}
                onChange={(e) => setEditingEmg({ ...editingEmg, order: Number(e.target.value) })}
                className="mt-1 w-full rounded border border-border px-2 py-1.5 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-semibold">Icon</span>
              <select
                value={editingEmg.icon}
                onChange={(e) => setEditingEmg({ ...editingEmg, icon: e.target.value })}
                className="mt-1 w-full rounded border border-border px-2 py-1.5 text-sm"
              >
                {['shield', 'medical', 'ambulance', 'phone', 'fire', 'help'].map((ic) => (
                  <option key={ic} value={ic}>
                    {ic}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <L10nField
            label="Emergency Contact Label"
            value={editingEmg.label}
            onChange={(label) => setEditingEmg({ ...editingEmg, label })}
            languages={languages}
            required
          />
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveEmergency()}
            className="rounded bg-primary px-4 py-1.5 text-xs font-semibold text-white"
          >
            Save Emergency Contact
          </button>
        </div>
      )}

      {/* Step 4: Holidays & Exam Days */}
      {activeStep === 'overrides' && (
        <div className="rounded border border-border p-4 space-y-4">
          <h2 className="text-base font-bold text-text">
            Step 4: Holidays &amp; Exam Days ({overrides.length})
          </h2>
          {overrides.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {overrides.map((ov) => (
                <button
                  key={ov.id}
                  type="button"
                  onClick={() => {
                    setEditingOv(structuredClone(ov));
                    setOvHoursText(ov.hours ? formatTimingCell(ov.hours) : '');
                  }}
                  className="rounded border border-border bg-surface-muted px-2.5 py-1 text-xs"
                >
                  {ov.date} ({ov.scope}) — {ov.type}
                </button>
              ))}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="block text-xs">
              <span className="font-semibold">Date (YYYY-MM-DD)</span>
              <input
                type="text"
                placeholder="2026-12-25"
                value={editingOv.date}
                onChange={(e) => setEditingOv({ ...editingOv, date: e.target.value })}
                className="mt-1 w-full rounded border border-border px-2 py-1.5 text-sm font-mono"
              />
            </label>
            <label className="block text-xs">
              <span className="font-semibold">Scope (&quot;all&quot; or Location ID)</span>
              <input
                type="text"
                value={editingOv.scope}
                onChange={(e) => setEditingOv({ ...editingOv, scope: e.target.value })}
                className="mt-1 w-full rounded border border-border px-2 py-1.5 text-sm font-mono"
              />
            </label>
            <label className="block text-xs">
              <span className="font-semibold">Type</span>
              <select
                value={editingOv.type}
                onChange={(e) =>
                  setEditingOv({ ...editingOv, type: e.target.value as Override['type'] })
                }
                className="mt-1 w-full rounded border border-border px-2 py-1.5 text-sm"
              >
                <option value="closed">closed</option>
                <option value="special">special</option>
              </select>
            </label>
            {editingOv.type === 'special' && (
              <label className="block text-xs">
                <span className="font-semibold">Special Hours</span>
                <input
                  type="text"
                  placeholder="09:00-14:00"
                  value={ovHoursText}
                  onChange={(e) => setOvHoursText(e.target.value)}
                  className="mt-1 w-full rounded border border-border px-2 py-1.5 text-sm font-mono"
                />
              </label>
            )}
          </div>
          <L10nField
            label="Reason"
            value={editingOv.reason}
            onChange={(reason) => setEditingOv({ ...editingOv, reason })}
            languages={languages}
            required
          />
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveOverride()}
            className="rounded bg-primary px-4 py-1.5 text-xs font-semibold text-white"
          >
            Save Override
          </button>
        </div>
      )}

      {/* Step 5: First-Day Checklists */}
      {activeStep === 'journeys' && (
        <div className="rounded border border-border p-4 space-y-4">
          <h2 className="text-base font-bold text-text">Step 5: First-Day Checklists (4 Roles)</h2>
          <div className="flex flex-wrap gap-2">
            {USER_ROLES.map((role) => {
              const hasSteps = Boolean(journeys.find((j) => j.role === role)?.steps.length);
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => {
                    setSelectedRole(role);
                    syncRoleForm(role, journeys, locations[0]?.id ?? '');
                  }}
                  className={`rounded border px-3 py-1.5 text-xs font-semibold ${
                    selectedRole === role
                      ? 'border-primary bg-primary text-white'
                      : hasSteps
                        ? 'border-green-300 bg-green-50 text-green-900'
                        : 'border-border bg-surface text-text'
                  }`}
                >
                  {role} ({hasSteps ? 'saved' : 'missing'})
                </button>
              );
            })}
          </div>

          <L10nField
            label={`Checklist Title (${selectedRole})`}
            value={editingJourney.title}
            onChange={(title) => setEditingJourney({ ...editingJourney, title })}
            languages={languages}
            required
          />

          <div className="space-y-3">
            {editingJourney.steps.map((step, idx) => (
              <div key={idx} className="rounded border border-border p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>Step {idx + 1}</span>
                  {editingJourney.steps.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingJourney({
                          ...editingJourney,
                          steps: editingJourney.steps.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-red-700 hover:underline"
                    >
                      Remove step
                    </button>
                  )}
                </div>
                <label className="block text-xs">
                  <span>Location</span>
                  <select
                    value={step.locationId}
                    onChange={(e) => {
                      const next = [...editingJourney.steps];
                      next[idx] = { ...step, locationId: e.target.value };
                      setEditingJourney({ ...editingJourney, steps: next });
                    }}
                    className="mt-1 w-full rounded border border-border px-2 py-1.5 text-sm"
                  >
                    <option value="">-- Pick location --</option>
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.id} — {l.name.en}
                      </option>
                    ))}
                  </select>
                </label>
                <L10nField
                  label="Optional Step Note"
                  value={step.note ?? { en: '' }}
                  onChange={(note) => {
                    const next = [...editingJourney.steps];
                    next[idx] = { ...step, note: note.en ? note : undefined };
                    setEditingJourney({ ...editingJourney, steps: next });
                  }}
                  languages={languages}
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setEditingJourney({
                  ...editingJourney,
                  steps: [
                    ...editingJourney.steps,
                    { order: editingJourney.steps.length + 1, locationId: locations[0]?.id ?? '' },
                  ],
                })
              }
              className="rounded border border-border px-3 py-1.5 text-xs font-semibold"
            >
              + Add Step
            </button>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveJourney()}
            className="rounded bg-primary px-4 py-1.5 text-xs font-semibold text-white"
          >
            Save {selectedRole} Checklist
          </button>
        </div>
      )}

      {/* Step 6: Situations & Ambiguous Words */}
      {activeStep === 'situations' && (
        <div className="space-y-6">
          <div className="rounded border border-border p-4 space-y-4">
            <h2 className="text-base font-bold text-text">
              Step 6A: Visitor Situations ({situations.length})
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-semibold">Situation ID</span>
                <input
                  type="text"
                  placeholder="SIT-HUNGRY"
                  value={editingSit.id}
                  onChange={(e) =>
                    setEditingSit({ ...editingSit, id: e.target.value.toUpperCase() })
                  }
                  className="mt-1 w-full rounded border border-border px-2 py-1.5 text-sm font-mono"
                />
              </label>
              <label className="flex items-center gap-2 pt-5 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={editingSit.isEmergency}
                  onChange={(e) => setEditingSit({ ...editingSit, isEmergency: e.target.checked })}
                />
                Emergency situation
              </label>
            </div>
            <TermMapField
              label="Visitor Phrases"
              value={editingSit.phrases}
              onChange={(phrases) => setEditingSit({ ...editingSit, phrases })}
              languages={languages}
            />
            <ListField
              label="Tags"
              items={editingSit.tags}
              onChange={(tags) => setEditingSit({ ...editingSit, tags })}
              placeholder="e.g. food"
            />
            <IdPicker
              label="Matching Locations"
              locations={locations}
              value={editingSit.locationIds}
              multiple
              onChange={(next) =>
                setEditingSit({ ...editingSit, locationIds: Array.isArray(next) ? next : [next] })
              }
            />
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveSituation()}
              className="rounded bg-primary px-4 py-1.5 text-xs font-semibold text-white"
            >
              Save Situation
            </button>
          </div>

          <div className="rounded border border-border p-4 space-y-4">
            <h2 className="text-base font-bold text-text">
              Step 6B: Ambiguous Words (Optional, {ambiguity.length})
            </h2>
            <label className="block text-xs max-w-xs">
              <span className="font-semibold">Group ID</span>
              <input
                type="text"
                placeholder="AMB-LAB"
                value={editingAmb.id}
                onChange={(e) => setEditingAmb({ ...editingAmb, id: e.target.value.toUpperCase() })}
                className="mt-1 w-full rounded border border-border px-2 py-1.5 text-sm font-mono"
              />
            </label>
            <TermMapField
              label="Ambiguous Terms"
              value={editingAmb.terms}
              onChange={(terms) => setEditingAmb({ ...editingAmb, terms })}
              languages={languages}
            />
            {editingAmb.options.map((opt, idx) => (
              <div key={idx} className="rounded border border-border p-3 space-y-2">
                <label className="block text-xs">
                  <span>Option {idx + 1} Location</span>
                  <select
                    value={opt.locationId}
                    onChange={(e) => {
                      const next = [...editingAmb.options];
                      next[idx] = { ...opt, locationId: e.target.value };
                      setEditingAmb({ ...editingAmb, options: next });
                    }}
                    className="mt-1 w-full rounded border border-border px-2 py-1.5 text-sm"
                  >
                    <option value="">-- Pick location --</option>
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.id} — {l.name.en}
                      </option>
                    ))}
                  </select>
                </label>
                <L10nField
                  label="One-line Difference"
                  value={opt.difference}
                  onChange={(difference) => {
                    const next = [...editingAmb.options];
                    next[idx] = { ...opt, difference };
                    setEditingAmb({ ...editingAmb, options: next });
                  }}
                  languages={languages}
                  required
                />
              </div>
            ))}
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveAmbiguity()}
              className="rounded border border-border px-4 py-1.5 text-xs font-semibold"
            >
              Save Ambiguity Group
            </button>
          </div>
        </div>
      )}

      {/* Back / Next Footer */}
      <div className="flex items-center justify-between border-t border-border pt-4">
        <button
          type="button"
          disabled={currentIdx <= 0}
          onClick={() => void goToStep(WIZARD_STEPS[currentIdx - 1]!.id)}
          className="rounded border border-border px-4 py-2 text-xs font-semibold disabled:opacity-40"
        >
          &larr; Back
        </button>
        {currentIdx < WIZARD_STEPS.length - 1 ? (
          <button
            type="button"
            onClick={() => void goToStep(WIZARD_STEPS[currentIdx + 1]!.id)}
            className="rounded bg-primary px-4 py-2 text-xs font-semibold text-white"
          >
            Next Step &rarr;
          </button>
        ) : (
          <Link
            to={`/admin/d/${datasetId}/publish`}
            className="rounded bg-primary px-4 py-2 text-xs font-semibold text-white"
          >
            Go to Publish &rarr;
          </Link>
        )}
      </div>
    </section>
  );
}
