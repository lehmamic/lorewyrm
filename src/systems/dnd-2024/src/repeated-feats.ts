import { type Choice, choiceKey, type Entry, type OpenChoice, type TracedEntry } from '@dm-tool/system-api';

export function isRepeatable(entry: Entry): boolean {
  const isMarked = (entry.data as { repeatable?: boolean } | undefined)?.repeatable === true;
  const choices: Choice[] = entry.choices ?? [];
  return isMarked && choices.length > 0 && choices.every(({ type }) => type === 'assign');
}

export function repeatedChoices({ entry, sources }: TracedEntry): OpenChoice[] {
  if (!entry || !isRepeatable(entry)) {
    return [];
  }
  const picks = [...new Set(sources.map(({ from }) => from))].slice(1).filter((from) => from.includes('#'));
  return picks.flatMap((pick) => {
    const [owner = '', pickId = ''] = pick.split('#');
    return (entry.choices ?? []).map((choice) => ({ key: choiceKey(owner, `${pickId}-${choice.id}`), choice }));
  });
}
