import { useLingui } from '@lingui/react/macro';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { type ComponentType, useEffect, useRef, useState } from 'react';

import {
  Alert,
  Button,
  ButtonVariant,
  Heading,
  Spinner,
  Stepper,
  StepState,
  Text,
  TextColor,
  Tone,
} from '@dm-tool/design-system';
import type { CharacterDraft, PluginPack, StepIssue, Workflow, WorkflowStep } from '@dm-tool/system-api';

import { useCompleteCharacterWorkflowMutation } from '../characters/use-complete-character-workflow-mutation';
import { useLocale } from '../i18n/locale-provider';
import { WizardCard, WizardFooter, WizardFooterEnd } from '../pages/campaigns/new-campaign-page.styled';
import { usePluginHost } from '../rule-engine/plugin-host-context';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';
import { GainsList } from './gains-list';
import { missingNameCode } from './issues';
import { ChoicesStep } from './steps/choices-step';
import { EquipmentStep } from './steps/equipment-step';
import { ReviewStep } from './steps/review-step';
import { SelectEntryStep } from './steps/select-entry-step';
import type { StepProps } from './steps/step-props';
import { TextStep } from './steps/text-step';
import { ValuesStep } from './steps/values-step';
import { useStepOptions } from './use-step-options';
import { SaveStatus, useWorkflowDraft } from './use-workflow-draft';
import { currentStep, visibleSteps } from './visible-steps';
import { WorkflowPreview } from './workflow-preview';
import { IssueList, RunnerLayout, SaveText } from './workflow-runner.styled';

const stepInputs: Partial<Record<WorkflowStep['kind'], ComponentType<StepProps>>> = {
  'select-entry': SelectEntryStep,
  choices: ChoicesStep,
  values: ValuesStep,
  equipment: EquipmentStep,
  text: TextStep,
  review: ReviewStep,
};

type StepIssues = { stepId: string; issues: StepIssue[] };

export type WorkflowRunnerProps = {
  characterId: string;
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
  characterId,
  workflow,
  pack,
  pluginId,
  name,
  savedStepId,
  character,
  finished,
}: WorkflowRunnerProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const localize = useLocalize();
  const host = usePluginHost();
  const entries = useRuleEntries() ?? undefined;
  const complete = useCompleteCharacterWorkflowMutation();
  const find = useFindEntry(pack);
  const { state, dispatch, goTo, flush, status, refusal } = useWorkflowDraft(
    characterId,
    {
      stepId: currentStep(visibleSteps(workflow, character), savedStepId).id,
      name: name ?? '',
      character,
      startValues: finished?.values ?? startValuesOf(pack),
    },
    savedStepId,
    find,
  );
  const [checked, setChecked] = useState<StepIssues | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const hasMoved = useRef(false);

  const steps = visibleSteps(workflow, state.character);
  const step = currentStep(steps, state.stepId);
  const index = steps.indexOf(step);
  const isLast = index === steps.length - 1;
  const issues = checked?.stepId === step.id ? checked.issues : [];
  const label = localize(step.label);
  const options = useStepOptions(pluginId, workflow.id, step.id, state.character);
  const StepInput = stepInputs[step.kind];
  const previewed =
    step.kind === 'review'
      ? []
      : (workflow.preview ?? []).flatMap((id) => pack.sheet?.sections.filter((section) => section.id === id) ?? []);

  useEffect(() => {
    if (checked && checked.issues.length > 0) {
      alertRef.current?.focus();
    }
  }, [checked]);

  useEffect(() => {
    if (hasMoved.current) {
      headingRef.current?.focus();
    }
  }, [step.id]);

  const moveTo = (stepId: string) => {
    hasMoved.current = true;
    setChecked(null);
    goTo(stepId);
  };

  const showProblem = (error: unknown) =>
    setChecked({
      stepId: step.id,
      issues: [{ code: 'failed', message: error instanceof Error ? error.message : t`Something went wrong.` }],
    });

  const next = async () => {
    setIsChecking(true);
    try {
      const found = await host.validateStep(
        pluginId,
        { workflow: workflow.id, step: step.id, character: state.character },
        { locale, entries },
      );
      const missing =
        isLast && !state.name.trim()
          ? [{ code: missingNameCode, message: t`Give the character a name to finish.` }]
          : [];
      const all = [...found, ...missing];
      if (all.length > 0) {
        setChecked({ stepId: step.id, issues: all });
        return;
      }
      if (!isLast) {
        moveTo(steps[index + 1]!.id);
        return;
      }
      if (!(await flush())) {
        throw new Error(t`The last changes are not saved yet. Try again.`);
      }
      await complete.execute({ input: { id: characterId, locale } });
    } catch (error) {
      showProblem(error);
    } finally {
      setIsChecking(false);
    }
  };

  const saveTexts: Record<SaveStatus, string> = {
    idle: '',
    saving: t`Saving…`,
    saved: t`Saved`,
    failed: refusal ? t`Could not save.` : t`Could not save. Your input is kept and saved with the next change.`,
  };

  return (
    <>
      <Stepper
        label={t`Steps`}
        steps={steps.map((candidate, position) => ({
          id: candidate.id,
          label: localize(candidate.label),
          state: position < index ? StepState.Done : position === index ? StepState.Current : StepState.Upcoming,
          stateLabel: position < index ? t`done` : position === index ? t`current` : t`upcoming`,
        }))}
        onStepClick={moveTo}
      />

      <RunnerLayout>
        <WizardCard>
          <Heading level={2} ref={headingRef} tabIndex={-1}>
            {label}
          </Heading>
          {step.description && <Text color={TextColor.Secondary}>{localize(step.description)}</Text>}
          {issues.length > 0 && (
            <Alert ref={alertRef} tabIndex={-1} tone={Tone.Danger} title={t`This step is not complete yet`}>
              <IssueList>
                {issues.map((issue, position) => (
                  <li key={`${issue.code}-${position}`}>{issue.message}</li>
                ))}
              </IssueList>
            </Alert>
          )}
          {status === SaveStatus.Failed && refusal && (
            <Alert tone={Tone.Danger} title={t`The server did not accept your last choice`} description={refusal} />
          )}
          {options?.hasFailed && (
            <Alert
              tone={Tone.Warning}
              title={t`The rule system could not narrow down this step`}
              description={t`You see everything it offers in general.`}
            />
          )}
          {options?.options.gains && options.options.gains.length > 0 && (
            <GainsList entryIds={options.options.gains} pack={pack} />
          )}
          {StepInput &&
            (options ? (
              <StepInput
                key={step.id}
                workflow={workflow}
                step={step}
                label={label}
                state={state}
                options={options.options}
                issues={issues}
                pack={pack}
                pluginId={pluginId}
                dispatch={dispatch}
              />
            ) : (
              <Spinner label={t`Loading the step`} />
            ))}

          <WizardFooter>
            <div>
              {index > 0 && (
                <Button
                  variant={ButtonVariant.Ghost}
                  iconStart={<ArrowLeft aria-hidden />}
                  onClick={() => moveTo(steps[index - 1]!.id)}
                >
                  {t`Back`}
                </Button>
              )}
            </div>
            <WizardFooterEnd>
              <SaveText $hasFailed={status === SaveStatus.Failed} role="status">
                {saveTexts[status]}
              </SaveText>
              <Button
                variant={ButtonVariant.Primary}
                iconStart={isLast ? <Check aria-hidden /> : undefined}
                iconEnd={isLast ? undefined : <ArrowRight aria-hidden />}
                isLoading={isChecking}
                onClick={() => void next()}
              >
                {isLast ? t`Finish` : t`Next`}
              </Button>
            </WizardFooterEnd>
          </WizardFooter>
        </WizardCard>
        {previewed.length > 0 && (
          <WorkflowPreview sections={previewed} pack={pack} pluginId={pluginId} character={state.character} />
        )}
      </RunnerLayout>
    </>
  );
}
