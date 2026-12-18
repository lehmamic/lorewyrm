import { describe, expect, it } from 'vitest';

import { ChecklistItemState } from '@dm-tool/design-system';

import { deriveNextSteps, NextStepId } from './next-steps';

describe('deriveNextSteps', () => {
  it('marks open steps of a fresh campaign and keeps sessions planned', () => {
    const steps = deriveNextSteps({
      pitch: ' ',
      coverImageId: null,
      rhythmKind: 'BY_ARRANGEMENT',
      hasPlayers: false,
    });

    expect(steps.map((step) => [step.id, step.state])).toEqual([
      [NextStepId.Pitch, ChecklistItemState.Open],
      [NextStepId.Cover, ChecklistItemState.Open],
      [NextStepId.Rhythm, ChecklistItemState.Open],
      [NextStepId.InvitePlayers, ChecklistItemState.Open],
      [NextStepId.FirstSession, ChecklistItemState.Planned],
    ]);
  });

  it('checks what is already done', () => {
    const steps = deriveNextSteps({
      pitch: 'A drowned kingdom',
      coverImageId: 'img',
      rhythmKind: 'WEEKLY',
      hasPlayers: true,
    });

    expect(steps.slice(0, 4).every((step) => step.state === ChecklistItemState.Done)).toBe(true);
  });
});
