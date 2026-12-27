import { useEffect, useState } from 'react';

import {
  type CharacterDraft,
  choiceKey,
  type FindEntry,
  type OpenChoice,
  openChoices,
  type StepOptions,
  type Workflow,
  type WorkflowStep,
} from '@lorewyrm/plugin-api';

import { useLocale } from '../i18n/locale-provider';
import { usePluginHost } from '../rule-engine/plugin-host-context';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { useStepInputs } from './step-inputs';

export type StepOptionsState = { options: StepOptions; hasFailed: boolean };

const nothingToAsk: StepOptionsState = { options: {}, hasFailed: false };

// stepId is null for a step of the app, the plugin does not know it.
export function useStepOptions(
  pluginId: string,
  workflowId: string,
  stepId: string | null,
  character: CharacterDraft,
): StepOptionsState | null {
  const host = usePluginHost();
  const { locale } = useLocale();
  const entries = useRuleEntries() ?? undefined;
  const inputs = useStepInputs();
  const [result, setResult] = useState<(StepOptionsState & { stepId: string }) | null>(null);

  useEffect(() => {
    if (stepId === null) {
      return;
    }
    let active = true;
    host.options(pluginId, { workflow: workflowId, step: stepId, character, ...inputs }, { locale, entries }).then(
      (options) => active && setResult({ stepId, options, hasFailed: false }),
      () => active && setResult({ stepId, options: {}, hasFailed: true }),
    );
    return () => {
      active = false;
    };
  }, [character, entries, host, inputs, locale, pluginId, stepId, workflowId]);

  if (stepId === null) {
    return nothingToAsk;
  }
  return result?.stepId === stepId ? result : null;
}

export function choicesOfStep(
  workflow: Workflow,
  step: WorkflowStep,
  options: StepOptions,
  character: CharacterDraft,
  find: FindEntry,
): OpenChoice[] {
  return (
    options.choices ??
    step.choices?.map((choice) => ({ key: choiceKey(workflow.id, choice.id), choice })) ??
    openChoices(character, find)
  );
}
