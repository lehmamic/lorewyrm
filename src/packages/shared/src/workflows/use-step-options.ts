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
} from '@dm-tool/system-api';

import { useLocale } from '../i18n/locale-provider';
import { usePluginHost } from '../rule-engine/plugin-host-context';

export type StepOptionsState = { options: StepOptions; hasFailed: boolean };

export function useStepOptions(
  pluginId: string,
  workflowId: string,
  stepId: string,
  character: CharacterDraft,
): StepOptionsState | null {
  const host = usePluginHost();
  const { locale } = useLocale();
  const [result, setResult] = useState<(StepOptionsState & { stepId: string }) | null>(null);

  useEffect(() => {
    let active = true;
    host.options(pluginId, { workflow: workflowId, step: stepId, character }, { locale }).then(
      (options) => active && setResult({ stepId, options, hasFailed: false }),
      () => active && setResult({ stepId, options: {}, hasFailed: true }),
    );
    return () => {
      active = false;
    };
  }, [character, host, locale, pluginId, stepId, workflowId]);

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
