import { describe, expect, it } from 'vitest';

import { AppCommandGroup } from '../app-commands';
import { CommandPrefix, isGroupInPrefix, parseCommandQuery } from './command-prefix';

describe('parseCommandQuery', () => {
  it.each([
    ['port', null, 'port'],
    ['', null, ''],
    ['> theme ', CommandPrefix.Commands, 'theme'],
    ['#fire', CommandPrefix.Compendium, 'fire'],
    [' @port', CommandPrefix.Content, 'port'],
    ['!', CommandPrefix.Sessions, ''],
  ])('reads %j', (input, prefix, text) => {
    expect(parseCommandQuery(input)).toEqual({ prefix, text });
  });
});

describe('isGroupInPrefix', () => {
  it('limits the groups to the prefix', () => {
    const groupsOf = (prefix: CommandPrefix | null) =>
      Object.values(AppCommandGroup).filter((group) => isGroupInPrefix(group, prefix));

    expect(groupsOf(null)).toEqual(Object.values(AppCommandGroup));
    expect(groupsOf(CommandPrefix.Commands)).toEqual([AppCommandGroup.Commands]);
    expect(groupsOf(CommandPrefix.Content)).toEqual([
      AppCommandGroup.World,
      AppCommandGroup.CampaignContent,
      AppCommandGroup.Characters,
    ]);
    expect(groupsOf(CommandPrefix.Compendium)).toEqual([AppCommandGroup.Compendium]);
    expect(groupsOf(CommandPrefix.Sessions)).toEqual([AppCommandGroup.Sessions]);
  });
});
