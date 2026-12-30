import { type OpenChoice, openChoices } from './character-entries.ts';
import type { FindEntry } from './entry-filter.ts';
import { entryLevelsOf } from './entry-levels.ts';
import { choiceKey } from './helpers.ts';
import type { EntryFilter, PluginPack, StepOptions, StepRequest } from './v1/schema-types.ts';

export type OfferFilters = ReadonlyMap<string, EntryFilter>;

function filtersOf(choices: readonly OpenChoice[]): OfferFilters {
  return new Map(
    choices.flatMap(({ key, choice }) => (choice.type === 'pick' && choice.from ? [[key, choice.from]] : [])),
  );
}

export function knownOfferFilters(
  pack: Pick<PluginPack, 'workflows'>,
  { workflow: workflowId, step: stepId, character }: StepRequest,
  find: FindEntry,
): OfferFilters {
  const workflow = pack.workflows?.find(({ id }) => id === workflowId);
  const declared = workflow?.steps.find(({ id }) => id === stepId)?.choices ?? [];
  return filtersOf([
    ...openChoices(character, find, entryLevelsOf(pack)),
    ...declared.map((choice) => ({ key: choiceKey(workflowId, choice.id), choice })),
  ]);
}

const conditionsOf = ({ types, tags, anyTags, ids, exceptIds }: EntryFilter) =>
  JSON.stringify([types, tags, anyTags, ids, exceptIds]);

// Null when the plugin offers no choice of its own, so that it is not asked again
export function answeredOfferFilters(known: OfferFilters, { choices = [] }: StepOptions): OfferFilters | null {
  const answered = filtersOf(choices);
  const isKnown = [...answered].every(([key, from]) => {
    const former = known.get(key);
    return former !== undefined && conditionsOf(former) === conditionsOf(from);
  });
  return isKnown ? null : new Map([...known, ...answered]);
}
