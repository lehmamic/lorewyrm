export type CommandQuery = { isCompendium: boolean; search: string };

const compendiumPrefix = '#';

export function parseCommandQuery(input: string): CommandQuery {
  const text = input.trimStart();

  return text.startsWith(compendiumPrefix)
    ? { isCompendium: true, search: text.slice(compendiumPrefix.length).trim() }
    : { isCompendium: false, search: text.trim() };
}
