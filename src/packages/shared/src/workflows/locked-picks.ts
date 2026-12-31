import {
  changesOf,
  type CharacterDraft,
  countRange,
  type OpenChoice,
  type StepOptions,
  type Workflow,
} from '@lorewyrm/plugin-api';

import { leftOf, picksOf } from '../features/pick-counts';
import { hasOtherPicks } from './workflow-draft';

// An entry taken again asks for more picks in the same choice. The server keeps the earlier ones, unless a swap took them away.
export function lockedPicksOf(
  { key, choice }: OpenChoice,
  workflow: Workflow,
  kept: CharacterDraft['choices'] | undefined,
  states: StepOptions['states'],
): readonly string[] {
  const former = picksOf(kept?.[key]);
  const isEnlarged = choice.type === 'pick' && countRange(choice.count).max > former.length;
  if (workflow.kind !== 'advance' || !isEnlarged || changesOf(choice).some(({ at }) => at === workflow.id)) {
    return [];
  }
  const lost = (states?.[key]?.limits ?? [])
    .filter(({ max, sparesKept }) => max === 0 && sparesKept !== true)
    .flatMap(({ options }) => options);
  return former.filter((id) => !lost.includes(id));
}

// A swap that is taken back locks its picks again, also those that the player gave up in between.
export function missingLockedPicks(
  offered: readonly OpenChoice[],
  workflow: Workflow,
  choices: CharacterDraft['choices'],
  kept: CharacterDraft['choices'],
  states: StepOptions['states'],
): CharacterDraft['choices'] {
  return Object.fromEntries(
    offered.flatMap((open) => {
      const { key, choice } = open;
      const locked = lockedPicksOf(open, workflow, kept, states);
      const picks = picksOf(choices[key]);
      if (choice.type !== 'pick' || leftOf(locked, picks).length === 0 || hasOtherPicks(choices, kept, key)) {
        return [];
      }
      const restored = [...locked, ...leftOf(picks, locked)].slice(0, countRange(choice.count).max);
      return [[key, choice.options ? { options: restored } : { entries: restored }]];
    }),
  );
}
