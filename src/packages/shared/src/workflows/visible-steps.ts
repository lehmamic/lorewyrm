import { type CharacterDraft, meetsPrerequisite, type Workflow, type WorkflowStep } from '@lorewyrm/plugin-api';

export function visibleSteps(
  workflow: Workflow,
  character: CharacterDraft,
  emptyStepIds: readonly string[] = [],
): WorkflowStep[] {
  return workflow.steps.filter(
    (step) => !emptyStepIds.includes(step.id) && (!step.when || meetsPrerequisite(step.when, character)),
  );
}

export function currentStep(steps: readonly WorkflowStep[], stepId: string): WorkflowStep {
  return steps.find((step) => step.id === stepId) ?? steps[0]!;
}
