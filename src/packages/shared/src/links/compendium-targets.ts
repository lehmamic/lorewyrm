import type { PluginPack } from '@lorewyrm/plugin-api';

import { LinkKind } from './link-kind';
import type { LinkTarget } from './link-target';

type LoadedCompendiumTarget = {
  readonly entryId: string;
  readonly replacedIds: readonly string[];
  readonly type: string;
  readonly name: string;
};

export function compendiumTargetsOf(loaded: readonly LoadedCompendiumTarget[]): LinkTarget[] {
  return loaded.map(({ entryId, replacedIds, type, name }) => ({
    kind: LinkKind.Compendium,
    id: entryId,
    replacedIds,
    name,
    aliases: [],
    category: type,
    isCampaignArticle: false,
  }));
}

export function unlistedIds(pack: PluginPack, listed: readonly LoadedCompendiumTarget[]): string[] {
  const known = new Set(listed.flatMap(({ entryId, replacedIds }) => [entryId, ...replacedIds]));

  return pack.entries
    .filter(({ id, replaces = [] }) => ![id, ...replaces].some((own) => known.has(own)))
    .map(({ id }) => id);
}
