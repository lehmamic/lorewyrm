import { AppCommandGroup } from '../app-commands';

export const CommandPrefix = {
  Commands: '>' as CommandPrefix,
  Compendium: '#' as CommandPrefix,
  Content: '@' as CommandPrefix,
  Sessions: '!' as CommandPrefix,
};
export type CommandPrefix = '>' | '#' | '@' | '!';

const groupsOfPrefix: Record<CommandPrefix, readonly AppCommandGroup[]> = {
  '>': [AppCommandGroup.Commands],
  '#': [AppCommandGroup.Compendium],
  '@': [AppCommandGroup.World, AppCommandGroup.CampaignContent, AppCommandGroup.Characters],
  '!': [AppCommandGroup.Sessions],
};

export type ParsedCommandQuery = {
  prefix: CommandPrefix | null;
  text: string;
};

export function parseCommandQuery(input: string): ParsedCommandQuery {
  const query = input.trimStart();
  const prefix = Object.values(CommandPrefix).find((candidate) => query.startsWith(candidate)) ?? null;

  return { prefix, text: (prefix ? query.slice(prefix.length) : query).trim() };
}

export function isGroupInPrefix(group: AppCommandGroup, prefix: CommandPrefix | null): boolean {
  return prefix === null || groupsOfPrefix[prefix].includes(group);
}
