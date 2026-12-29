import type { ReactNode } from 'react';

import {
  type AppCommand,
  AppCommandGroup,
  type AppCommandHit,
  AppCommandSearchKind,
  type AppCommandSection,
  type AppCommandValues,
} from '../app-commands';
import { activationOf, CommandActivation } from './command-activation';
import { CommandPrefix, isGroupInPrefix, type ParsedCommandQuery } from './command-prefix';
import { maxHitsPerGroup, type RankedGroup, rankHits } from './rank-hits';
import { commandKey, type RecentCommand } from './recent-commands';
import type { ListHits } from './use-list-hits';
import type { QueryHits } from './use-query-hits';

export const BarGroup = {
  Next: 'next' as const,
  Recent: 'recent' as const,
};
export type BarGroup = 'next' | 'recent' | AppCommandGroup | AppCommandSection;

export type BarItem = {
  key: string;
  command: AppCommand;
  activation: CommandActivation;
  parameters: AppCommandValues;
  title: string;
  description?: string;
  keywords?: readonly string[];
  icon?: ReactNode;
  group: BarGroup;
  isMatchedBySource?: boolean;
};

export type BarItemSources = {
  commands: readonly AppCommand[];
  recents: readonly RecentCommand[];
  lists: ListHits;
  queries: QueryHits;
};

function toCommandItem(command: AppCommand, group: BarGroup): BarItem[] {
  const activation = activationOf(command);

  return activation
    ? [
        {
          key: command.id,
          command,
          activation,
          parameters: {},
          title: activation === CommandActivation.Run ? command.title : `${command.title}…`,
          icon: command.icon,
          group,
        },
      ]
    : [];
}

function toHitItem(command: AppCommand, hit: AppCommandHit, group: BarGroup): BarItem {
  return {
    key: commandKey(command.id, hit.parameters),
    command,
    activation: CommandActivation.Run,
    parameters: hit.parameters,
    title: hit.title,
    description: hit.description,
    keywords: hit.keywords,
    icon: hit.icon ?? command.icon,
    group,
  };
}

function hitItemsOf(command: AppCommand, { lists, queries }: BarItemSources, group: BarGroup): BarItem[] {
  if (command.search?.kind === AppCommandSearchKind.Query) {
    return queries
      .hitsOf(command)
      .map((hit) => ({ ...toHitItem(command, hit, group), isMatchedBySource: queries.isCurrent }));
  }

  return lists.hitsOf(command).map((hit) => toHitItem(command, hit, group));
}

function nextItems({ commands, lists }: BarItemSources): BarItem[] {
  return commands.flatMap((command) => {
    const next = lists.nextOf(command);
    return next ? [toHitItem(command, next, BarGroup.Next)] : [];
  });
}

function recentItems({ commands, recents, lists }: BarItemSources): BarItem[] {
  return recents.flatMap(({ commandId, parameters, title }) => {
    const command = commands.find(({ id }) => id === commandId);
    if (!command) {
      return [];
    }
    if (Object.keys(parameters).length === 0) {
      return toCommandItem(command, BarGroup.Recent);
    }

    const key = commandKey(commandId, parameters);
    const hit = lists.hitsOf(command).find((candidate) => commandKey(commandId, candidate.parameters) === key);
    const isGone = !hit && lists.isLoaded(command);

    return isGone ? [] : [toHitItem(command, hit ?? { key, title, parameters }, BarGroup.Recent)];
  });
}

function startItems(sources: BarItemSources): RankedGroup<BarGroup, BarItem>[] {
  const next = nextItems(sources);
  const nextKeys = new Set(next.map(({ key }) => key));
  const recent = recentItems(sources)
    .filter(({ key }) => !nextKeys.has(key))
    .slice(0, maxHitsPerGroup);

  return rankHits([...next, ...recent], '', []);
}

export function searchItems(
  { prefix, text }: ParsedCommandQuery,
  sources: BarItemSources,
): RankedGroup<BarGroup, BarItem>[] {
  if (!prefix && !text) {
    return startItems(sources);
  }

  const groupOf = (command: AppCommand, group: AppCommandGroup): BarGroup =>
    prefix === CommandPrefix.Commands ? command.section : group;
  const notLoaded = new Map<BarGroup, number>();
  const items = sources.commands.flatMap((command) => {
    const group = command.search?.group;
    const showsCommand = isGroupInPrefix(AppCommandGroup.Commands, prefix);
    const showsHits = group && isGroupInPrefix(group, prefix) && (text !== '' || group !== AppCommandGroup.Commands);

    if (showsHits) {
      const shownIn = groupOf(command, group);
      notLoaded.set(shownIn, (notLoaded.get(shownIn) ?? 0) + sources.queries.notLoadedOf(command));
    }

    return [
      ...(showsCommand ? toCommandItem(command, groupOf(command, AppCommandGroup.Commands)) : []),
      ...(showsHits ? hitItemsOf(command, sources, groupOf(command, group)) : []),
    ];
  });

  return rankHits(items, text, recentKeysOf(sources.recents), notLoaded);
}

export function pickItems(
  command: AppCommand,
  text: string,
  sources: BarItemSources,
): RankedGroup<BarGroup, BarItem>[] {
  const group: BarGroup = command.search?.group ?? AppCommandGroup.Commands;

  return rankHits(
    hitItemsOf(command, sources, group),
    text,
    recentKeysOf(sources.recents),
    new Map<BarGroup, number>([[group, sources.queries.notLoadedOf(command)]]),
  );
}

function recentKeysOf(recents: readonly RecentCommand[]): string[] {
  return recents.map(({ commandId, parameters }) => commandKey(commandId, parameters));
}
