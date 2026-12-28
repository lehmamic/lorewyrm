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

import { visibleSteps } from '../workflows/visible-steps';

export type OfferedChoice = OpenChoice & { step: WorkflowStep };

export function choicesOfOfferedStep(
  workflow: Workflow,
  step: WorkflowStep,
  options: StepOptions,
  character: CharacterDraft,
  find: FindEntry,
): OpenChoice[] {
  if (!options.choices && !step.choices && step.kind !== 'choices') {
    return [];
  }
  return (
    options.choices ??
    step.choices?.map((choice) => ({ key: choiceKey(workflow.id, choice.id), choice })) ??
    openChoices(character, find)
  );
}

export function offeredChoices(
  workflow: Workflow,
  character: CharacterDraft,
  find: FindEntry,
  optionsOfSteps: ReadonlyMap<string, StepOptions> = new Map(),
): OfferedChoice[] {
  const found = new Map<string, OfferedChoice>();
  for (const step of visibleSteps(workflow, character)) {
    for (const open of choicesOfOfferedStep(workflow, step, optionsOfSteps.get(step.id) ?? {}, character, find)) {
      if (!found.has(open.key)) {
        found.set(open.key, { ...open, step });
      }
    }
  }
  return [...found.values()];
}
