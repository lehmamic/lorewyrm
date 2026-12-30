import { type CharacterDraft, type ChoiceSelection, splitPickKey } from '@lorewyrm/plugin-api';

export function picksOf(selection: ChoiceSelection | undefined): string[] {
  return selection?.options ?? selection?.entries ?? [];
}

export function countOf(ids: readonly string[], wanted: string): number {
  return ids.filter((id) => id === wanted).length;
}

// What is left of the ids after each of the others took one of its kind away.
export function leftOf(ids: readonly string[], others: readonly string[]): string[] {
  const left = [...others];
  return ids.filter((id) => {
    const index = left.indexOf(id);
    if (index < 0) {
      return true;
    }
    left.splice(index, 1);
    return false;
  });
}

export function comparable(selection: ChoiceSelection | undefined): string {
  return JSON.stringify(
    selection && {
      ...selection,
      ...(selection.options && { options: [...selection.options].sort() }),
      ...(selection.entries && { entries: [...selection.entries].sort() }),
    },
  );
}

export function answersOfPicks(choices: CharacterDraft['choices'], base: string): [string, ChoiceSelection][] {
  return Object.entries(choices)
    .filter(([key]) => splitPickKey(key).base === base)
    .sort(([one], [other]) => splitPickKey(one).pick - splitPickKey(other).pick);
}

// An answer that one of the picks had and none has now, first the one that stood at this key.
export function missingAnswer(
  former: CharacterDraft['choices'],
  choices: CharacterDraft['choices'],
  key: string,
): ChoiceSelection | undefined {
  const { base } = splitPickKey(key);
  const before = answersOfPicks(former, base);
  const left = leftOf(
    before.map(([, answer]) => comparable(answer)),
    answersOfPicks(choices, base).map(([, answer]) => comparable(answer)),
  );
  const missing = before.filter(([, answer]) => left.includes(comparable(answer)));
  return (missing.find(([one]) => one === key) ?? missing[0])?.[1];
}
