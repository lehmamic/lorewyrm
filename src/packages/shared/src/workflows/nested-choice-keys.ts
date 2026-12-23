import { type Choice, choiceKey, type ChoiceOption } from '@lorewyrm/plugin-api';

function nestedChoices(options: readonly ChoiceOption[]): Choice[] {
  return options
    .flatMap((option) => option.grants ?? [])
    .flatMap((grant) =>
      grant.type === 'choice'
        ? [grant.choice, ...(grant.choice.type === 'pick' ? nestedChoices(grant.choice.options ?? []) : [])]
        : [],
    );
}

export function nestedChoiceKeys(key: string, options: readonly ChoiceOption[], kept: readonly string[]): string[] {
  const owner = key.slice(0, key.lastIndexOf('#'));
  const isKept = (option: ChoiceOption) => kept.includes(option.id);
  const keptIds = nestedChoices(options.filter(isKept)).map(({ id }) => id);
  return nestedChoices(options.filter((option) => !isKept(option)))
    .filter(({ id }) => !keptIds.includes(id))
    .map(({ id }) => choiceKey(owner, id));
}
