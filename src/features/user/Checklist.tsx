import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useActiveDataset } from '../../app/layout';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { PageHeader } from '../../components/PageHeader';
import { PaperCard } from '../../components/PaperCard';
import { StatusStamp } from '../../components/StatusStamp';
import { TicketDivider } from '../../components/TicketDivider';
import { getText, USER_ROLES } from '../../data/schemas';
import type { Location, UserRole } from '../../data/types';
import { getOpenStatus, useCampusNow } from '../../lib/hours';
import CarryCard from './CarryCard';
import {
  getSavedRole,
  isValidUserRole,
  saveRole,
  useChecklistTicks,
  usePackedTicks,
} from './hooks/usePortalPrefs';
import { formatStatusLabel, useUserT } from './hooks/useUserT';
import { PortalShell } from './PortalShell';
import { cacheEmergencyContacts } from './services/emergencyCache';

/**
 * First-day Checklist screen — responsive 2-column split on laptop/desktop
 * (left progress summary & role overview, right interactive step timeline),
 * clean single-column flow on mobile.
 */
export function Checklist() {
  const { role: roleParam } = useParams<{ role?: string }>();
  const dataset = useActiveDataset();
  const navigate = useNavigate();
  const { ut, language } = useUserT();

  const datasetId = dataset.config.id;
  const campusName = getText(dataset.config.name, language);
  const basePath = `/c/${datasetId}`;

  const activeRole: UserRole = useMemo(() => {
    if (isValidUserRole(roleParam)) return roleParam;
    return getSavedRole(datasetId) ?? 'student';
  }, [roleParam, datasetId]);

  const [expandedStepKey, setExpandedStepKey] = useState<string | null>(null);
  const [resetToast, setResetToast] = useState(false);
  const nowDate = useCampusNow();

  const { tickedIds, toggleTick, resetTicks } = useChecklistTicks(datasetId, activeRole);
  const { packedKeys, togglePacked, resetPacked } = usePackedTicks(datasetId, activeRole);

  useEffect(() => {
    cacheEmergencyContacts(datasetId, dataset.emergency);
  }, [datasetId, dataset.emergency]);

  useEffect(() => {
    saveRole(datasetId, activeRole);
  }, [datasetId, activeRole]);

  const locationMap = useMemo(
    () =>
      new Map<string, Location>(dataset.locations.filter((l) => !l.deleted).map((l) => [l.id, l])),
    [dataset.locations],
  );

  const journey = useMemo(
    () => dataset.journeys.find((j) => j.role === activeRole) ?? null,
    [dataset.journeys, activeRole],
  );

  const sortedSteps = useMemo(() => {
    if (!journey) return [];
    return [...journey.steps].sort((a, b) => a.order - b.order);
  }, [journey]);

  const totalSteps = sortedSteps.length;
  const doneSteps = sortedSteps.filter((step) =>
    tickedIds.includes(`${step.order}:${step.locationId}`),
  ).length;
  const progressPct = totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0;

  const handleRoleSwitch = (nextRole: UserRole) => {
    saveRole(datasetId, nextRole);
    setExpandedStepKey(null);
    setResetToast(false);
    navigate(`${basePath}/checklist/${nextRole}`, { replace: true });
  };

  const handleReset = () => {
    resetTicks();
    resetPacked();
    setResetToast(true);
  };

  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (progressPct / 100) * ringCircumference;

  return (
    <PortalShell
      datasetId={datasetId}
      activeTab="checklist"
      backdrop="gradient"
      campusName={campusName}
    >
      <PageHeader
        backTo={basePath}
        backLabel={ut('portal.back')}
        title={ut('portal.checklist.headline')}
        lowercaseTitle
        titleId="checklist-title"
        lang={language}
      />

      {/* Role switcher segmented controls */}
      <div
        role="group"
        aria-label={ut('portal.chooseYourRole')}
        className="mb-5 flex flex-wrap gap-2"
      >
        {USER_ROLES.map((r) => (
          <Chip
            key={r}
            surface="navy"
            active={activeRole === r}
            lang={language}
            onClick={() => handleRoleSwitch(r)}
          >
            {ut(`checklist.roles.${r}`)}
          </Chip>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Summary & Progress Column (4 cols on desktop) */}
        <PaperCard as="section" ariaLabel="Checklist progress summary" className="lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <h2 id="journey-card-title" lang={language} className="pi-card-title">
                {journey ? getText(journey.title, language) : ut(`checklist.roles.${activeRole}`)}
              </h2>
              <p lang={language} className="pi-card-count">
                {ut('portal.checklist.progress', { done: doneSteps, total: totalSteps })}
              </p>
            </div>

            <div className="relative hidden h-[92px] w-[92px] shrink-0 items-center justify-center sm:flex">
              <svg viewBox="0 0 96 96" className="h-full w-full -rotate-90" aria-hidden="true">
                <circle cx="48" cy="48" r={ringRadius} fill="none" stroke="var(--paper-edge)" strokeWidth="7" />
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--olive)"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <span className="pi-tabular absolute text-[18px] font-bold text-[var(--ink)]">
                {progressPct}%
              </span>
            </div>
          </div>

          {/* Linear progress bar (accessible role="progressbar") */}
          <div
            role="progressbar"
            aria-valuenow={doneSteps}
            aria-valuemin={0}
            aria-valuemax={totalSteps}
            aria-label={ut('portal.checklist.progress', { done: doneSteps, total: totalSteps })}
            className="h-2 w-full overflow-hidden rounded-full bg-[var(--paper-edge)]"
          >
            <div
              className="h-full rounded-full bg-[var(--espresso)] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {totalSteps > 0 ? (
            <div className="pt-2">
              <Button variant="secondary" fullWidth onClick={handleReset}>
                {ut('portal.checklist.reset')}
              </Button>
              {resetToast ? (
                <p role="status" className="mt-2 text-center text-[12px] font-medium text-[var(--olive-ink)]">
                  {ut('portal.checklist.resetConfirm')}
                </p>
              ) : null}
            </div>
          ) : null}
        </PaperCard>

        {/* Steps Timeline Column (8 cols on desktop) */}
        <PaperCard notched as="section" ariaLabelledBy="journey-card-title" className="lg:col-span-8">
          <div className="flex items-baseline justify-between gap-2 pb-1">
            <span className="pi-section-label">{ut(`checklist.roles.${activeRole}`)}</span>
            <span className="pi-card-count">
              {doneSteps}/{totalSteps}
            </span>
          </div>

          <TicketDivider />

          {sortedSteps.length === 0 ? (
            <p lang={language} className="py-8 text-center text-[13.5px] text-[var(--ink-muted)]">
              {ut('portal.checklist.empty')}
            </p>
          ) : (
            <ol className="space-y-3 pt-2">
              {sortedSteps.map((step) => {
                const stepKey = `${step.order}:${step.locationId}`;
                const loc = locationMap.get(step.locationId);
                const isDone = tickedIds.includes(stepKey);
                const isExpanded = expandedStepKey === stepKey;
                const numFormatted = String(step.order).padStart(2, '0');
                const status = loc ? getOpenStatus(loc, dataset.overrides, nowDate) : null;

                return (
                  <li
                    key={stepKey}
                    className="rounded-[16px] border border-[var(--paper-edge)] bg-[var(--paper-card)] p-3.5 transition-shadow hover:shadow-xs"
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isDone}
                        onClick={() => {
                          toggleTick(stepKey);
                          setResetToast(false);
                        }}
                        aria-label={
                          isDone
                            ? ut('portal.checklist.markUndone', { num: numFormatted })
                            : ut('portal.checklist.markDone', { num: numFormatted })
                        }
                        className="-ml-1.5 -mt-1 inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-transparent"
                      >
                        <span
                          className={`pi-tick-circle ${isDone ? 'pi-tick-circle--done' : ''}`}
                          aria-hidden="true"
                        >
                          {isDone ? (
                            <svg width="15" height="15" viewBox="0 0 18 18" fill="none">
                              <path
                                d="M4 9.5 L7.5 13 L14.5 5.5"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="pi-tick-stroke"
                              />
                            </svg>
                          ) : null}
                        </span>
                      </button>

                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedStepKey(isExpanded ? null : stepKey)}
                        className="min-w-0 flex-1 cursor-pointer border-none bg-transparent p-0 text-left"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="pi-tabular text-[12px] font-bold text-[var(--terracotta-ink)]">
                            {numFormatted}
                          </span>
                          {status ? (
                            <StatusStamp
                              state={status.state}
                              label={formatStatusLabel(status, ut, language, 'compact')}
                              lang={language}
                            />
                          ) : null}
                        </div>

                        <p
                          lang={language}
                          className={`mt-0.5 text-[17px] font-semibold leading-snug break-words ${
                            isDone ? 'text-[var(--ink-muted)] line-through' : 'text-[var(--ink)]'
                          }`}
                        >
                          {loc ? getText(loc.name, language) : step.locationId}
                        </p>

                        {step.note ? (
                          <p
                            lang={language}
                            className="mt-1 text-[13px] leading-relaxed text-[var(--ink-muted)] break-words"
                          >
                            {getText(step.note, language)}
                          </p>
                        ) : null}

                        <span className="mt-2 inline-block text-[12px] font-semibold text-[var(--espresso)] underline underline-offset-2">
                          {isExpanded
                            ? ut('portal.checklist.collapseStep')
                            : ut('portal.checklist.expandStep')}
                        </span>
                      </button>
                    </div>

                    {isExpanded && loc ? (
                      <div className="mt-3 space-y-3 pl-0 sm:pl-10">
                        <CarryCard
                          embedded
                          interactive
                          documents={loc.documents}
                          itemKeyPrefix={stepKey}
                          packedKeys={packedKeys}
                          onTogglePacked={togglePacked}
                        />

                        <Button to={`${basePath}/l/${loc.id}`} variant="primary" fullWidth>
                          {ut('portal.checklist.openDetails')}
                        </Button>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          )}
        </PaperCard>
      </div>
    </PortalShell>
  );
}

export default Checklist;
