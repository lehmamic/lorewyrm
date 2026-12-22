import { describe, expect, it } from 'vitest';

import { ChecklistItemState } from '@lorewyrm/design-system';

import { deriveNextSteps, NextStepId } from './next-steps';

describe('deriveNextSteps', () => {
  it('marks open steps of a fresh campaign', () => {
    const steps = deriveNextSteps({
      pitch: ' ',
      coverImageId: null,
      rhythmKind: 'BY_ARRANGEMENT',
      hasPlayers: false,
      hasSessions: false,
    });

    expect(steps.map((step) => [step.id, step.state])).toEqual([
      [NextStepId.Pitch, ChecklistItemState.Open],
      [NextStepId.Cover, ChecklistItemState.Open],
      [NextStepId.Rhythm, ChecklistItemState.Open],
      [NextStepId.InvitePlayers, ChecklistItemState.Open],
      [NextStepId.FirstSession, ChecklistItemState.Open],
    ]);
  });

  it('checks what is already done', () => {
    const steps = deriveNextSteps({
      pitch: 'A drowned kingdom',
      coverImageId: 'img',
      rhythmKind: 'WEEKLY',
      hasPlayers: true,
      hasSessions: true,
    });

    expect(steps.every((step) => step.state === ChecklistItemState.Done)).toBe(true);
  });
});
