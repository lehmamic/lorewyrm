import {
  changesOf,
  type CharacterDraft,
  countRange,
  type OpenChoice,
  type StepOptions,
  type Workflow,
} from '@lorewyrm/plugin-api';

import { picksOf } from '../features/pick-counts';

// An entry taken again asks for more picks in the same choice. The server keeps the earlier ones, unless a swap took them away.
export function stayingPicks(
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
