import { useLingui } from '@lingui/react/macro';
import { Save } from 'lucide-react';
import { type ComponentType, useEffect, useId, useRef, useState } from 'react';

import { AppThemeScope, Button, Heading, Spinner, Stepper, StepState, Text, TextColor } from '@lorewyrm/design-system';
import type { CharacterDraft, PluginPack, StepOptions, Workflow, WorkflowStep } from '@lorewyrm/plugin-api';

import { useCharacterSheet } from '../character-sheet/use-character-sheet';
import { offeredChoices } from '../features/offered-choices';
import { PluginText } from '../links/plugin-text';
import { QuietLinksProvider } from '../links/quiet-links-context';
import { useMeasures } from '../measures/use-measures';
import { PluginDisplay } from '../plugin-display/plugin-display';
import { PluginDisplaySurface } from '../plugin-display/plugin-display-surface';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';
import { CreationHead } from './creation-head';
import type { CreationHost } from './creation-host';
import { CreationLevel } from './creation-level';
import { GainsList } from './gains-list';
import { listKeysOf, onePerList } from './joined-issues';
import { ownedIdsOfStep } from './owned-ids-of-step';
import { RunnerButtons } from './runner-footer';
import { RunnerNotices } from './runner-notices';
import { isShopIssue } from './shop/purchase-issues';
import { ShopSection } from './shop/shop-section';
import { ChoicesStep } from './steps/choices-step';
import { EquipmentStep } from './steps/equipment-step';
import { NameStep } from './steps/name-step';
import { ReviewStep } from './steps/review-step';
import { SelectEntryStep } from './steps/select-entry-step';
import type { StepProps } from './steps/step-props';
import { TextStep } from './steps/text-step';
import { ValuesStep } from './steps/values-step';
import { loadedSteps, useOptionsByStep } from './summary/use-options-by-step';
import { useFallenChoices } from './use-fallen-choices';
import { useLeaveWorkflow } from './use-leave-workflow';
import { useLockedChoices } from './use-locked-choices';
import { emptyStepIds as emptyStepsOf } from './use-step-checks';
import { useStepOptions } from './use-step-options';
import { useStepProgress } from './use-step-progress';
import { SaveStatus, useWorkflowDraft } from './use-workflow-draft';
import { currentStep, isPluginStep, nameStepId, type ShownStep, visibleSteps, wizardSteps } from './visible-steps';
import { WorkflowPreview } from './workflow-preview';
import { RunnerCard, RunnerLayout } from './workflow-runner.styled';
import type { WorkflowSaving } from './workflow-saving';

// These show what a step gains in the rows of its choices.
const rowKinds: readonly WorkflowStep['kind'][] = ['select-entry', 'choices'];

const stepInputs: Partial<Record<WorkflowStep['kind'], ComponentType<StepProps>>> = {
  'select-entry': SelectEntryStep,
  choices: ChoicesStep,
  values: ValuesStep,
  equipment: EquipmentStep,
  text: TextStep,
  review: ReviewStep,
};

export type ShownSteps = {
  step: string;
  steps: readonly { id: string; label: string }[];
  // Steps that hide because they offer nothing, also the shown one.
  emptySteps: readonly string[];
  isLoaded: boolean;
};

export type WorkflowRunnerProps = {
  saving: WorkflowSaving;
  onStepsShown?: (shown: ShownSteps) => void;
  workflow: Workflow;
  pack: PluginPack;
  pluginId: string;
  name: string | null;
  savedStepId: string;
  character: CharacterDraft;
  finished: CharacterDraft | null;
  creation?: CreationHost;
  // Set while a level above the first belongs to a creation.
  isLevelOfCreation?: boolean;
  // Another level was open before, so the focus goes to the heading.
  hasChangedLevel?: boolean;
};

function startValuesOf(pack: PluginPack): Record<string, number> {
  return Object.fromEntries(
    Object.entries(pack.values ?? {}).flatMap(([key, value]) =>
      value.default === undefined ? [] : [[key, value.default]],
    ),
  );
}

export function WorkflowRunner({
  saving,
  onStepsShown,
  workflow,
  pack,
  pluginId,
  name,
  savedStepId,
  character,
  finished,
  creation = {},
  isLevelOfCreation = false,
  hasChangedLevel = false,
}: WorkflowRunnerProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  const isCreation = workflow.kind === 'create' || isLevelOfCreation;
  const { level = 1, startLevel = 1 } = character;
  const hasLevels = isCreation && startLevel > 1;
  const previousLevel = level - 1;
  const nextLevel = level + 1;
  const { state, dispatch, goTo, flush, runAfterSave, status, refusal } = useWorkflowDraft(
    saving,
    {
      stepId: currentStep(wizardSteps(workflow, character), savedStepId).id,
      name: name ?? '',
      character,
      startValues: finished?.values ?? startValuesOf(pack),
    },
    savedStepId,
    find,
  );
  const [isShellUnnamed, setShellUnnamed] = useState(false);
  const problemRef = useRef<HTMLDivElement>(null);
  const openPointsRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const finishButtonRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const hasMoved = useRef(hasChangedLevel);
  const levelTextId = useId();

  const askedStepIds = visibleSteps(workflow, state.character).flatMap(({ id, kind }) =>
    kind === 'review' ? [] : [id],
  );
  const answers = useOptionsByStep(pluginId, workflow.id, askedStepIds, state.character);
  const knownOptions = answers.byStep;
  const optionsByStep = loadedSteps(knownOptions, askedStepIds);
  const offered = offeredChoices(
    workflow,
    state.character,
    find,
    new Map(Object.entries(knownOptions ?? {}).map(([id, loaded]) => [id, loaded.options])),
  );
  const states = Object.assign(
    {},
    ...Object.values(knownOptions ?? {}).map((loaded) => loaded.options.states),
  ) as StepOptions['states'];
  const fallen = useFallenChoices(offered, state.character.choices, optionsByStep !== null, state.fallen, find);
  const isAnswered =
    answers.isCurrent && optionsByStep !== null && askedStepIds.every((id) => !optionsByStep[id]!.hasFailed);
  useLockedChoices(workflow, state.character, offered, states, isAnswered, find, dispatch);
  const emptyStepIds = emptyStepsOf(workflow, knownOptions, state.character, find);
  const steps = wizardSteps(
    workflow,
    state.character,
    emptyStepIds.filter((id) => id !== state.stepId),
  );
  const pluginSteps = steps.filter(isPluginStep);
  const step = currentStep(steps, state.stepId);
  const pluginStep = isPluginStep(step) ? step : null;
  const index = steps.indexOf(step);
  const isLast = index === steps.length - 1;
  const isReview = step.kind === 'review';
  const labelOf = (candidate: ShownStep) => (isPluginStep(candidate) ? localize(candidate.label) : t`Name`);
  const label = labelOf(step);
  const options = useStepOptions(pluginId, workflow.id, pluginStep?.id ?? null, state.character);
  const sheet = useCharacterSheet(pluginId, state.character, true);
  const StepInput = pluginStep ? stepInputs[pluginStep.kind] : undefined;
  const previewed = isReview
    ? []
    : (workflow.preview ?? []).flatMap((id) => pack.sheet?.sections.filter((section) => section.id === id) ?? []);

  const listKeys = listKeysOf(offered);
  const {
    isLeft,
    isChecked,
    issuesOf,
    openIssuesOf,
    openCountOf,
    reach,
    isComplete,
    openPoints,
    readiness,
    finishAttempt,
  } = useStepProgress({
    pluginId,
    workflow,
    steps,
    step,
    name: state.name,
    character: state.character,
    find,
    listKeys,
    finished,
  });
  const stepIssues = issuesOf(step);
  const { problem, forget, finish, goBackALevel, close, isFinishing, isReturning, isClosing } = useLeaveWorkflow({
    flush,
    isComplete,
    complete: saving.complete,
    returnToPreviousLevel: saving.returnToPreviousLevel,
  });

  useEffect(() => {
    if (problem) {
      problemRef.current?.focus();
    }
  }, [problem]);

  useEffect(() => {
    const hasFocusElsewhere =
      document.activeElement !== document.body && document.activeElement !== finishButtonRef.current;
    if (finishAttempt > 0 && !hasFocusElsewhere) {
      openPointsRef.current?.focus();
    }
  }, [finishAttempt]);

  useEffect(() => {
    if (hasMoved.current) {
      headingRef.current?.focus();
    }
  }, [step.id]);

  const shownSteps = JSON.stringify({
    step: step.id,
    steps: steps.map((candidate) => ({ id: candidate.id, label: labelOf(candidate) })),
    emptySteps: emptyStepIds,
    isLoaded: options !== null,
  } satisfies ShownSteps);
  useEffect(() => {
    onStepsShown?.(JSON.parse(shownSteps) as ShownSteps);
  }, [onStepsShown, shownSteps]);

  const moveTo = (stepId: string) => {
    hasMoved.current = true;
    const told = fallen.filter(({ stepId: asking }) => asking === step.id).map(({ key }) => key);
    if (told.length > 0 && stepId !== step.id) {
      dispatch({ type: 'forgetFallen', keys: told });
    }
    forget();
    setShellUnnamed(false);
    reach(stepId);
    goTo(stepId);
  };

  const { close: leave } = creation;
  const saveAndClose = leave && (() => void close(() => leave(state.name.trim())));
  const draftSaving =
    isLast && isReview && readiness === 'open' && saveAndClose
      ? { isSaving: isClosing, save: saveAndClose }
      : undefined;
  const isUntouched = state.character.entries.length === 0 && Object.keys(state.character.choices).length === 0;
  const player = creation.renderPlayer?.(runAfterSave);
  const leaveAsShell = () => {
    if (state.name.trim()) {
      saveAndClose?.();
      return;
    }
    setShellUnnamed(true);
    nameInputRef.current?.focus();
  };

  const hasChosen = (candidate: ShownStep) => {
    if (!isPluginStep(candidate)) {
      return state.name.trim() !== '';
    }
    return (
      offered.some(({ step: asking, key }) => asking.id === candidate.id && key in state.character.choices) ||
      (candidate.entries !== undefined && ownedIdsOfStep(candidate.entries, state.character, find).length > 0)
    );
  };
  const stateOf = (candidate: ShownStep, openCount: number) => {
    if (candidate.id === step.id) {
      return StepState.Current;
    }
    if (openCount > 0) {
      return isLeft(candidate) ? StepState.Incomplete : StepState.Upcoming;
    }
    return isChecked(candidate) && (isLeft(candidate) || hasChosen(candidate)) ? StepState.Done : StepState.Upcoming;
  };
  const stepperSteps = steps.map((candidate) => {
    const count = openCountOf(candidate);
    const shown = stateOf(candidate, count);
    const openLabel = count > 0 ? t`${count} open` : null;
    const stateLabels: Record<StepState, string> = {
      upcoming: openLabel ?? t`upcoming`,
      current: openLabel ? `${t`current`}, ${openLabel}` : t`current`,
      done: t`done`,
      incomplete: openLabel ?? t`open points`,
    };
    return { id: candidate.id, label: labelOf(candidate), state: shown, stateLabel: stateLabels[shown], count };
  });

  return (
    <QuietLinksProvider value>
      {isCreation && (
        <PluginDisplay theme={pack.sheet?.header ? pack.theme : null}>
          <CreationHead
            name={state.name}
            workflow={
              isLevelOfCreation ? (pack.workflows?.find(({ kind }) => kind === 'create') ?? workflow) : workflow
            }
            pack={pack}
            pluginId={pluginId}
            character={state.character}
            sheet={sheet}
            coverUrl={creation.coverUrl}
            avatar={creation.renderAvatar?.(pluginStep && !isLevelOfCreation ? () => moveTo(nameStepId) : undefined)}
            actions={
              saveAndClose &&
              !draftSaving && (
                <AppThemeScope>
                  <Button iconStart={<Save aria-hidden />} isLoading={isClosing} onClick={saveAndClose}>
                    {t`Save and close`}
                  </Button>
                </AppThemeScope>
              )
            }
          />
        </PluginDisplay>
      )}
      {hasLevels && <CreationLevel id={levelTextId} level={level} startLevel={startLevel} />}
      <Stepper label={t`Steps`} steps={stepperSteps} onStepClick={moveTo} canJump />

      <PluginDisplay theme={pack.theme} surface={PluginDisplaySurface.Bare}>
        <RunnerLayout>
          <RunnerCard>
            <Heading level={2} ref={headingRef} tabIndex={-1} aria-describedby={hasLevels ? levelTextId : undefined}>
              {label}
            </Heading>
            {pluginStep?.description && (
              <Text color={TextColor.Secondary}>
                <PluginText>{measures.text(localize(pluginStep.description))}</PluginText>
              </Text>
            )}
            <RunnerNotices
              problem={problem}
              problemRef={problemRef}
              openPoints={
                isReview || finishAttempt > 0
                  ? openPoints((id) => (id === step.id ? headingRef.current?.focus() : moveTo(id)))
                  : null
              }
              openPointsRef={openPointsRef}
              isAllChosen={isReview && readiness === 'complete'}
              stepIssues={
                isReview
                  ? []
                  : onePerList(
                      stepIssues.filter((issue) => !isShopIssue(issue)),
                      listKeys,
                    )
              }
              refusal={status === SaveStatus.Failed ? refusal : null}
              hasNarrowingFailed={options?.hasFailed === true}
            />
            {!(pluginStep && rowKinds.includes(pluginStep.kind)) && options?.options.gains?.length ? (
              <GainsList entryIds={options.options.gains} pack={pack} pluginId={pluginId} />
            ) : null}
            {!pluginStep && (
              <NameStep
                name={state.name}
                error={
                  stepIssues[0]?.message ??
                  (isShellUnnamed && !state.name.trim() ? t`Give the character a name.` : undefined)
                }
                inputRef={nameInputRef}
                onRename={(next) => dispatch({ type: 'rename', name: next })}
                pictures={creation.renderPictures?.(flush)}
                player={player}
                isLeaving={isClosing}
                onLeaveAsShell={player && saveAndClose && isUntouched ? leaveAsShell : undefined}
              />
            )}
            {pluginStep && pluginStep.kind !== 'equipment' && openIssuesOf(step).some(isShopIssue) && (
              <ShopSection
                shop={undefined}
                pack={pack}
                character={state.character}
                finished={finished}
                issues={openIssuesOf(step)}
                dispatch={dispatch}
                onEmptied={() => headingRef.current?.focus()}
              />
            )}
            {pluginStep &&
              StepInput &&
              (options ? (
                <StepInput
                  key={step.id}
                  workflow={workflow}
                  steps={pluginSteps}
                  step={pluginStep}
                  label={label}
                  state={state}
                  options={options.options}
                  areOptionsCurrent={options.isCurrent}
                  issues={stepIssues}
                  openIssues={openIssuesOf(step)}
                  optionsByStep={optionsByStep}
                  offered={offered}
                  pack={pack}
                  pluginId={pluginId}
                  sheet={sheet}
                  finished={finished}
                  openStep={moveTo}
                  fallenNames={fallen.filter(({ stepId }) => stepId === step.id).map(({ text }) => text)}
                  dispatch={(action) => dispatch(action.type === 'choose' ? { ...action, states } : action)}
                />
              ) : (
                <Spinner label={t`Loading the step`} />
              ))}

            <RunnerButtons
              status={status}
              isRefused={refusal != null}
              isFinishing={isFinishing}
              draftSaving={draftSaving}
              finishButtonRef={finishButtonRef}
              onBack={
                index > 0
                  ? () => moveTo(steps[index - 1]!.id)
                  : isLevelOfCreation
                    ? () => void goBackALevel()
                    : undefined
              }
              backLabel={index === 0 && isLevelOfCreation ? t`Back to level ${previousLevel}` : undefined}
              isReturning={isReturning}
              onNext={isLast ? undefined : () => moveTo(steps[index + 1]!.id)}
              onFinish={() => void finish()}
              continueLabel={hasLevels && level < startLevel ? t`Continue to level ${nextLevel}` : undefined}
            />
          </RunnerCard>
          {previewed.length > 0 && (
            <WorkflowPreview
              sections={previewed}
              pack={pack}
              pluginId={pluginId}
              character={state.character}
              sheet={sheet}
              offered={offered}
            />
          )}
        </RunnerLayout>
      </PluginDisplay>
    </QuietLinksProvider>
  );
}
