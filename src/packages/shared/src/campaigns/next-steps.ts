import { ChecklistItemState } from '@lorewyrm/design-system';

import { RhythmKind } from './rhythm-draft';

export const NextStepId = {
  Pitch: 'pitch' as NextStepId,
  Cover: 'cover' as NextStepId,
  Rhythm: 'rhythm' as NextStepId,
  InvitePlayers: 'invite-players' as NextStepId,
  FirstSession: 'first-session' as NextStepId,
};
export type NextStepId = 'pitch' | 'cover' | 'rhythm' | 'invite-players' | 'first-session';

export type NextStep = {
  id: NextStepId;
  state: ChecklistItemState;
};

type CampaignProgress = {
  pitch?: string | null;
  coverImageId?: string | null;
  rhythmKind: string;
  hasPlayers: boolean;
  hasSessions: boolean;
};

function doneWhen(condition: boolean): ChecklistItemState {
  return condition ? ChecklistItemState.Done : ChecklistItemState.Open;
}

export function deriveNextSteps(campaign: CampaignProgress): NextStep[] {
  return [
    { id: NextStepId.Pitch, state: doneWhen(Boolean(campaign.pitch?.trim())) },
    { id: NextStepId.Cover, state: doneWhen(Boolean(campaign.coverImageId)) },
    { id: NextStepId.Rhythm, state: doneWhen(campaign.rhythmKind !== RhythmKind.ByArrangement) },
    { id: NextStepId.InvitePlayers, state: doneWhen(campaign.hasPlayers) },
    { id: NextStepId.FirstSession, state: doneWhen(campaign.hasSessions) },
  ];
}
