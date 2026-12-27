import { useLingui } from '@lingui/react/macro';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { type ComponentType, useEffect, useRef, useState } from 'react';

import {
  Alert,
  AppThemeScope,
  Button,
  ButtonVariant,
  Heading,
  Spinner,
  Stepper,
  StepState,
  Text,
  TextColor,
  Tone,
} from '@lorewyrm/design-system';
import type { CharacterDraft, PluginPack, Workflow, WorkflowStep } from '@lorewyrm/plugin-api';

import { useCharacterSheet } from '../character-sheet/use-character-sheet';
import { useErrorMessage } from '../feedback/use-error-message';
import { PluginText } from '../links/plugin-text';
import { QuietLinksProvider } from '../links/quiet-links-context';
import { useMeasures } from '../measures/use-measures';
import { PluginDisplay } from '../plugin-display/plugin-display';
import { PluginDisplaySurface } from '../plugin-display/plugin-display-surface';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';
import { GainsList } from './gains-list';
import { missingNameCode } from './issues';
import { type OpenPoint, OpenPoints } from './open-points';
import { originOfChoice } from './origin-of-choice';
import { ChoicesStep } from './steps/choices-step';
import { EquipmentStep } from './steps/equipment-step';
import { ReviewStep } from './steps/review-step';
import { SelectEntryStep } from './steps/select-entry-step';
import type { StepProps } from './steps/step-props';
import { TextStep } from './steps/text-step';
import { ValuesStep } from './steps/values-step';
import { useEmptySteps, useStepIssues } from './use-step-checks';
import { useStepOptions } from './use-step-options';
import { SaveStatus, useWorkflowDraft } from './use-workflow-draft';
import { currentStep, visibleSteps } from './visible-steps';
import { WizardFooterEnd } from './wizard.styled';
import { WorkflowPreview } from './workflow-preview';
import { IssueList, RunnerCard, RunnerFooter, RunnerLayout, SaveText } from './workflow-runner.styled';
import type { WorkflowSaving } from './workflow-saving';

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
}: WorkflowRunnerProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const messageOf = useErrorMessage();
  const find = useFindEntry(pack);
  const asksForName = finished === null;
  const { state, dispatch, goTo, flush, status, refusal } = useWorkflowDraft(
    saving,
    {
      stepId: currentStep(visibleSteps(workflow, character), savedStepId).id,
      name: name ?? '',
      character,
      startValues: finished?.values ?? startValuesOf(pack),
    },
    savedStepId,
    find,
  );
  const positionOf = (stepId: string) => workflow.steps.findIndex(({ id }) => id === stepId);
  const [furthest, setFurthest] = useState(() => positionOf(state.stepId));
  const [finishAttempt, setFinishAttempt] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [isFinishing, setIsFinishing] = useState(false);
  const problemRef = useRef<HTMLDivElement>(null);
  const openPointsRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const finishButtonRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const hasMoved = useRef(false);

  const emptyStepIds = useEmptySteps(pluginId, workflow, state.character, pack);
  const steps = visibleSteps(
    workflow,
    state.character,
    emptyStepIds.filter((id) => id !== state.stepId),
  );
  const step = currentStep(steps, state.stepId);
  const index = steps.indexOf(step);
  const isLast = index === steps.length - 1;
  const isReview = step.kind === 'review';
  const label = localize(step.label);
  const options = useStepOptions(pluginId, workflow.id, step.id, state.character);
  const sheet = useCharacterSheet(pluginId, state.character, true);
  const StepInput = stepInputs[step.kind];
  const previewed = isReview
    ? []
    : (workflow.preview ?? []).flatMap((id) => pack.sheet?.sections.filter((section) => section.id === id) ?? []);

  const isSeen = ({ id }: WorkflowStep) => positionOf(id) <= furthest;
  const isPassed = (candidate: WorkflowStep) =>
    candidate === step ? positionOf(candidate.id) < furthest || finishAttempt > 0 : isSeen(candidate);
  const { issues, check } = useStepIssues(
    pluginId,
    workflow,
    steps.filter((candidate) => isPassed(candidate)),
    state.character,
  );
  const missingName =
    !asksForName || state.name.trim()
      ? []
      : [{ code: missingNameCode, message: t`Give the character a name to finish.` }];
  const nameStep = steps.find(({ kind }) => kind === 'text') ?? steps.at(-1)!;
  const issuesOf = (candidate: WorkflowStep) =>
    isPassed(candidate)
      ? [...(issues[candidate.id] ?? []), ...(candidate === nameStep && !isReview ? missingName : [])]
      : [];
  const stepIssues = isReview && finishAttempt > 0 ? missingName : issuesOf(step);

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
    steps: steps.map((candidate) => ({ id: candidate.id, label: localize(candidate.label) })),
    emptySteps: emptyStepIds,
    isLoaded: options !== null,
  } satisfies ShownSteps);
  useEffect(() => {
    onStepsShown?.(JSON.parse(shownSteps) as ShownSteps);
  }, [onStepsShown, shownSteps]);

  const moveTo = (stepId: string) => {
    hasMoved.current = true;
    setProblem(null);
    setFinishAttempt(0);
    setFurthest((known) => Math.max(known, positionOf(stepId)));
    goTo(stepId);
  };

  const withOrigin = (message: string, choice: string) => {
    const origin = originOfChoice(choice, find);
    return origin ? `${message} (${localize(origin.name)})` : message;
  };

  const openPoints: OpenPoint[] = [
    ...steps.flatMap((candidate) =>
      (issues[candidate.id] ?? []).map(({ message, choice }, position, all) => ({
        id: `${candidate.id}-${position}`,
        stepLabel: localize(candidate.label),
        message:
          choice && all.filter((other) => other.message === message).length > 1 ? withOrigin(message, choice) : message,
        open: () => (candidate === step ? headingRef.current?.focus() : moveTo(candidate.id)),
      })),
    ),
    ...missingName.map(({ message }) => ({
      id: missingNameCode,
      stepLabel: localize(isReview ? step.label : nameStep.label),
      message,
      open: () => (isReview ? nameInputRef.current?.focus() : moveTo(nameStep.id)),
    })),
  ];

  const finish = async () => {
    setIsFinishing(true);
    setProblem(null);
    try {
      const found = await check(steps.map(({ id }) => id));
      if (missingName.length > 0 || Object.values(found).some((open) => open.length > 0)) {
        setFinishAttempt((count) => count + 1);
        return;
      }
      if (!(await flush())) {
        setProblem(t`The last changes are not saved yet. Try again.`);
        return;
      }
      await saving.complete();
    } catch (error) {
      const isKept = await flush();
      setProblem(messageOf(error, isKept ? { kept: t`Your draft is kept.` } : {}));
    } finally {
      setIsFinishing(false);
    }
  };

  const stateOf = (candidate: WorkflowStep) => {
    if (candidate === step) {
      return StepState.Current;
    }
    if (!isSeen(candidate)) {
      return StepState.Upcoming;
    }
    return issuesOf(candidate).length > 0 ? StepState.Incomplete : StepState.Done;
  };
  const stateLabels: Record<StepState, string> = {
    upcoming: t`upcoming`,
    current: t`current`,
    done: t`done`,
    incomplete: t`open points`,
  };

  const saveTexts: Record<SaveStatus, string> = {
    idle: '',
    saving: t`Saving…`,
    saved: t`Saved`,
    failed: refusal ? t`Could not save.` : t`Could not save. Your input is kept and saved with the next change.`,
  };

  return (
    <QuietLinksProvider value>
      <Stepper
        label={t`Steps`}
        steps={steps.map((candidate) => ({
          id: candidate.id,
          label: localize(candidate.label),
          state: stateOf(candidate),
          stateLabel: stateLabels[stateOf(candidate)],
        }))}
        onStepClick={moveTo}
      />

      <PluginDisplay theme={pack.theme} surface={PluginDisplaySurface.Bare}>
        <RunnerLayout>
          <RunnerCard>
            <Heading level={2} ref={headingRef} tabIndex={-1}>
              {label}
            </Heading>
            {step.description && (
              <Text color={TextColor.Secondary}>
                <PluginText>{measures.text(localize(step.description))}</PluginText>
              </Text>
            )}
            {problem && (
              <Alert
                ref={problemRef}
                tabIndex={-1}
                tone={Tone.Danger}
                title={t`This could not be finished`}
                description={problem}
              />
            )}
            {(isReview || finishAttempt > 0) && openPoints.length > 0 ? (
              <OpenPoints points={openPoints} ref={openPointsRef} />
            ) : (
              !isReview &&
              stepIssues.length > 0 && (
                <Alert tone={Tone.Warning} role="status" title={t`This step is not complete yet`}>
                  <IssueList>
                    {stepIssues.map((issue, position) => (
                      <li key={`${issue.code}-${position}`}>{issue.message}</li>
                    ))}
                  </IssueList>
                </Alert>
              )
            )}
            {status === SaveStatus.Failed && refusal != null && (
              <Alert
                tone={Tone.Danger}
                title={t`The server did not accept your last choice`}
                description={messageOf(refusal)}
              />
            )}
            {options?.hasFailed && (
              <Alert
                tone={Tone.Warning}
                title={t`The rule system could not narrow down this step`}
                description={t`You see everything it offers in general.`}
              />
            )}
            {options?.options.gains && options.options.gains.length > 0 && (
              <GainsList entryIds={options.options.gains} pack={pack} pluginId={pluginId} />
            )}
            {StepInput &&
              (options ? (
                <StepInput
                  key={step.id}
                  workflow={workflow}
                  steps={steps}
                  step={step}
                  label={label}
                  state={state}
                  options={options.options}
                  issues={stepIssues}
                  pack={pack}
                  pluginId={pluginId}
                  sheet={sheet}
                  asksForName={asksForName}
                  nameInputRef={nameInputRef}
                  openStep={moveTo}
                  dispatch={dispatch}
                />
              ) : (
                <Spinner label={t`Loading the step`} />
              ))}

            <RunnerFooter>
              <div>
                {index > 0 && (
                  <AppThemeScope>
                    <Button
                      variant={ButtonVariant.Ghost}
                      iconStart={<ArrowLeft aria-hidden />}
                      onClick={() => moveTo(steps[index - 1]!.id)}
                    >
                      {t`Back`}
                    </Button>
                  </AppThemeScope>
                )}
              </div>
              <WizardFooterEnd>
                <SaveText $hasFailed={status === SaveStatus.Failed} role="status">
                  {saveTexts[status]}
                </SaveText>
                <AppThemeScope>
                  <Button
                    ref={finishButtonRef}
                    variant={ButtonVariant.Primary}
                    iconStart={isLast ? <Check aria-hidden /> : undefined}
                    iconEnd={isLast ? undefined : <ArrowRight aria-hidden />}
                    isLoading={isFinishing}
                    onClick={() => (isLast ? void finish() : moveTo(steps[index + 1]!.id))}
                  >
                    {isLast ? t`Finish` : t`Next`}
                  </Button>
                </AppThemeScope>
              </WizardFooterEnd>
            </RunnerFooter>
          </RunnerCard>
          {previewed.length > 0 && (
            <WorkflowPreview
              sections={previewed}
              pack={pack}
              pluginId={pluginId}
              character={state.character}
              sheet={sheet}
            />
          )}
        </RunnerLayout>
      </PluginDisplay>
    </QuietLinksProvider>
  );
}
