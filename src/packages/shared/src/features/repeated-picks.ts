import {
  type CharacterDraft,
  chosenOptions,
  type Grant,
  type OpenChoice,
  pickKey,
  pickWithin,
  splitPickKey,
  type StepOptions,
  type TracedEntry,
} from '@lorewyrm/plugin-api';

import { choicesOfPick } from '../workflows/nested-choice-keys';
import type { PickDefinition } from './chosen-lists';
import { countOf, picksOf } from './pick-counts';

type Choices = CharacterDraft['choices'];

export type PickPlace = { key: string; id: string; pick: number };

export function placeOfPick(keys: readonly string[], choices: Choices, index: number): PickPlace | null {
  const places = keys.flatMap((key) =>
    picksOf(choices[key]).map((id, position, ids) => ({ key, id, pick: countOf(ids.slice(0, position + 1), id) })),
  );
  return places[index] ?? null;
}

export function pickNumbers(key: string, count: number): number[] {
  const { pick: around } = splitPickKey(key);
  return [...new Set(Array.from({ length: count }, (_, index) => pickWithin(around, index + 1)))];
}

const entriesIn = (grants: readonly Grant[] = []) =>
  grants.flatMap((grant) => (grant.type === 'entry' ? [grant.entry] : []));

export type PickSurroundings = {
  choice: PickDefinition;
  choices: Choices;
  traced: readonly TracedEntry[];
  states: StepOptions['states'];
  offered?: readonly OpenChoice[];
};

// All choices that any pick of this option brings, each once, without the number of its pick.
export function choicesOfOption(
  { key, id }: Pick<PickPlace, 'key' | 'id'>,
  { choice, choices, traced, states, offered = [] }: PickSurroundings,
): OpenChoice[] {
  const option = choice.options?.find((candidate) => candidate.id === id);
  const found = new Map<string, OpenChoice>();
  const entries = new Set<string>();
  const pending = option ? entriesIn(option.grants) : [id];
  const add = (open: OpenChoice) => {
    const { base } = splitPickKey(open.key);
    if (!found.has(base)) {
      found.set(base, { key: base, choice: open.choice });
      for (const [key, answer] of Object.entries(choices)) {
        if (splitPickKey(key).base !== base) {
          continue;
        }
        pending.push(...(answer.entries ?? []));
        pending.push(...chosenOptions(open.choice, answer).flatMap(({ grants }) => entriesIn(grants)));
      }
    }
  };
  if (option) {
    choicesOfPick(key, option, 1).forEach(add);
  }
  for (const made of states?.[key]?.options?.[id]?.choices ?? []) {
    const known = offered.find((open) => splitPickKey(open.key).base === made);
    add({ key: made, choice: known?.choice ?? { id: made.slice(made.lastIndexOf('#') + 1), type: 'pick', count: 1 } });
  }
  for (let next = pending.shift(); next; next = pending.shift()) {
    const entry = traced.find((one) => one.id === next);
    if (entry && !entries.has(next)) {
      entries.add(next);
      entry.choices.forEach(add);
      pending.push(...entriesIn(entry.grants));
    }
  }
  return [...found.values()];
}

// Hands the answers on, so that those of the pick that goes stand at the last one, which closes.
export function withPickLast(
  place: PickPlace,
  { keysBeside, ...around }: PickSurroundings & { keysBeside: ReadonlySet<string> },
): Choices {
  const { choices } = around;
  const all = pickNumbers(place.key, countOf(picksOf(choices[place.key]), place.id));
  const numbers = all.slice(all.indexOf(pickWithin(splitPickKey(place.key).pick, place.pick)));
  if (numbers.length < 2) {
    return choices;
  }
  const next = { ...choices };
  for (const { key: base } of choicesOfOption(place, around)) {
    const keys = numbers.map((pick) => pickKey(base, pick));
    for (const [index, key] of keys.entries()) {
      if (keysBeside.has(key)) {
        continue;
      }
      const from = keys[(index + 1) % keys.length]!;
      const answer = index === keys.length - 1 && keysBeside.has(from) ? undefined : choices[from];
      if (answer) {
        next[key] = answer;
      } else {
        delete next[key];
      }
    }
  }
  return next;
}

// The app finds the choices of an entry itself, those with a key of the plugin only by the option that names them.
export function closedMadeKeys(choices: Choices, states: StepOptions['states'] = {}): string[] {
  return Object.entries(states).flatMap(([key, { options = {} }]) =>
    Object.entries(options).flatMap(([id, { choices: made = [] }]) => {
      const numbers = pickNumbers(key, countOf(picksOf(choices[key]), id));
      return Object.keys(choices).filter((answered) => {
        const { base, pick } = splitPickKey(answered);
        return made.includes(base) && !numbers.includes(pick);
      });
    }),
  );
}
