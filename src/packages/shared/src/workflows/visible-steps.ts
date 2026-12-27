import { type CharacterDraft, meetsPrerequisite, type Workflow, type WorkflowStep } from '@lorewyrm/plugin-api';

// The app's own step; step ids of plugins are slugs, so the dot cannot collide.
export const nameStepId = 'app.name';

export type NameStep = { id: typeof nameStepId; kind: 'name' };

export type ShownStep = WorkflowStep | NameStep;

const nameStep: NameStep = { id: nameStepId, kind: 'name' };

export const isPluginStep = (step: ShownStep): step is WorkflowStep => step.kind !== 'name';

// The steps of the plugin.
export function visibleSteps(
  workflow: Workflow,
  character: CharacterDraft,
  emptyStepIds: readonly string[] = [],
): WorkflowStep[] {
  return workflow.steps.filter(
    (step) => !emptyStepIds.includes(step.id) && (!step.when || meetsPrerequisite(step.when, character)),
  );
}

// The steps of the wizard, with the own ones of the app.
export function wizardSteps(
  workflow: Workflow,
  character: CharacterDraft,
  emptyStepIds: readonly string[] = [],
): ShownStep[] {
  const steps = visibleSteps(workflow, character, emptyStepIds);
  return workflow.kind === 'create' ? [nameStep, ...steps] : steps;
}

export function currentStep<Step extends { id: string }>(steps: readonly Step[], stepId: string): Step {
  return steps.find((step) => step.id === stepId) ?? steps[0]!;
}
