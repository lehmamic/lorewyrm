import {
  type Choice,
  choiceKey,
  type ChoiceOption,
  numberedPicks,
  type OpenChoice,
  pickWithin,
  splitPickKey,
} from '@lorewyrm/plugin-api';

function nestedIn(option: ChoiceOption): Choice[] {
  return (option.grants ?? []).flatMap((grant) =>
    grant.type === 'choice'
      ? [grant.choice, ...(grant.choice.type === 'pick' ? (grant.choice.options ?? []).flatMap(nestedIn) : [])]
      : [],
  );
}

export function choicesOfPick(key: string, option: ChoiceOption, pick: number): OpenChoice[] {
  const { base, pick: around } = splitPickKey(key);
  const owner = base.slice(0, base.lastIndexOf('#'));
  return nestedIn(option).map((choice) => ({
    key: choiceKey(owner, choice.id, pickWithin(around, pick)),
    choice,
  }));
}

export function nestedChoiceKeys(key: string, options: readonly ChoiceOption[], picked: readonly string[]): string[] {
  return numberedPicks(picked).flatMap(({ id, pick }) => {
    const option = options.find((candidate) => candidate.id === id);
    return option ? choicesOfPick(key, option, pick).map((open) => open.key) : [];
  });
}

export function droppedChoiceKeys(
  key: string,
  options: readonly ChoiceOption[],
  before: readonly string[],
  picked: readonly string[],
): string[] {
  const kept = nestedChoiceKeys(key, options, picked);
  const ids = [...new Set(options.map(({ id }) => id))];
  const known = [...nestedChoiceKeys(key, options, ids), ...nestedChoiceKeys(key, options, before)];
  return [...new Set(known)].filter((nested) => !kept.includes(nested));
}
