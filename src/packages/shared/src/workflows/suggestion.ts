import { type CharacterDraft, type Choice, type ChoiceSelection } from '@lorewyrm/plugin-api';

import { valuesForSpend } from './budget';
import { pickAction } from './pick-action';
import type { WorkflowDraftAction } from './workflow-draft';

const sorted = (values: readonly (string | number)[] = []) => [...values].sort();

function sortedPairs(record: Record<string, number> = {}): [string, number][] {
  return Object.entries(record)
    .filter(([, value]) => value !== 0)
    .sort(([left], [right]) => left.localeCompare(right));
}

function fingerprint({ options, entries, assign, spend, rolls }: ChoiceSelection): string {
  return JSON.stringify([sorted(options), sorted(entries), sortedPairs(assign), sortedPairs(spend), sorted(rolls)]);
}

const hasSameRolls = (left: ChoiceSelection, right: ChoiceSelection) =>
  left.rolls !== undefined && JSON.stringify(sorted(left.rolls)) === JSON.stringify(sorted(right.rolls));

export function suggestionApplies(
  choice: Choice,
  suggested: ChoiceSelection,
  selection: ChoiceSelection = {},
): boolean {
  // A suggestion never replaces dice.
  const needsDice = choice.type === 'roll' || (choice.type === 'table' && !choice.allowPick);
  return (!needsDice || hasSameRolls(suggested, selection)) && fingerprint(suggested) !== fingerprint(selection);
}

export function suggestionAction(
  choiceKey: string,
  choice: Choice,
  suggested: ChoiceSelection,
  character: CharacterDraft,
): WorkflowDraftAction {
  const selection = character.choices[choiceKey];
  const choose = { type: 'choose', key: choiceKey } as const;
  switch (choice.type) {
    case 'pick': {
      const ids = (choice.options ? suggested.options : suggested.entries) ?? [];
      const picked = (choice.options ? selection?.options : selection?.entries) ?? [];
      return pickAction(choiceKey, choice, picked, ids);
    }
    case 'budget': {
      const { spend, values } = valuesForSpend(choice, suggested.spend ?? {}, character.values, selection?.spend);
      return { ...choose, selection: Object.keys(spend).length > 0 ? { spend } : null, values };
    }
    case 'roll': {
      const assign = suggested.assign ?? {};
      return { ...choose, selection: { rolls: selection?.rolls ?? [], assign }, values: assign };
    }
    case 'assign':
    case 'table':
      return { ...choose, selection: suggested };
  }
}
