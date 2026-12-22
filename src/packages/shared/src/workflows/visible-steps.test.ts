import { describe, expect, it } from 'vitest';

import type { CharacterDraft, Workflow } from '@lorewyrm/plugin-api';

import { currentStep, visibleSteps } from './visible-steps';

const workflow: Workflow = {
  id: 'rest',
  label: { en: 'Rest' },
  steps: [
    { id: 'length', label: { en: 'Length' }, kind: 'choices' },
    { id: 'bed', label: { en: 'Bed' }, kind: 'text', when: { value: 'pips', min: 1 } },
    { id: 'review', label: { en: 'Review' }, kind: 'review' },
  ],
};
const character = (pips: number): CharacterDraft => ({ systemId: 'demo', values: { pips }, choices: {}, entries: [] });

describe('visibleSteps', () => {
  it('hides a step whose condition is not met', () => {
    expect(visibleSteps(workflow, character(0)).map((step) => step.id)).toEqual(['length', 'review']);
    expect(visibleSteps(workflow, character(1)).map((step) => step.id)).toEqual(['length', 'bed', 'review']);
  });

  it('starts at the first step when the saved one is gone', () => {
    const steps = visibleSteps(workflow, character(0));

    expect(currentStep(steps, 'review').id).toBe('review');
    expect(currentStep(steps, 'bed').id).toBe('length');
  });
});
