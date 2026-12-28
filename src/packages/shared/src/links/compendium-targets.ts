import type { Entry, PluginPack } from '@lorewyrm/plugin-api';

import { LinkKind } from './link-kind';
import type { LinkTarget } from './link-target';

type LoadedCompendiumTarget = {
  readonly entryId: string;
  readonly replacedIds: readonly string[];
  readonly type: string;
  readonly name: string;
  readonly wordForms?: readonly string[];
  readonly listForms?: readonly string[];
};

type EntryForms = Pick<LoadedCompendiumTarget, 'wordForms' | 'listForms'>;

export function compendiumTargetsOf(loaded: readonly LoadedCompendiumTarget[], pack: PluginPack | null): LinkTarget[] {
  const definitions = new Map(pack?.entryTypes?.map((definition) => [definition.type, definition]));

  return loaded.map(({ entryId, replacedIds, type, name, wordForms, listForms }) => ({
    kind: LinkKind.Compendium,
    id: entryId,
    replacedIds,
    name,
    aliases: [],
    wordForms,
    listForms,
    category: type,
    typeDefinition: definitions.get(type) ?? null,
    isCampaignArticle: false,
  }));
}

export function unlistedIds(pack: PluginPack, listed: readonly LoadedCompendiumTarget[]): string[] {
  const known = new Set(listed.flatMap(({ entryId, replacedIds }) => [entryId, ...replacedIds]));

  return pack.entries
    .filter(({ id, replaces = [] }) => ![id, ...replaces].some((own) => known.has(own)))
    .map(({ id }) => id);
}

// Why: like the server, a variant of the first source brings only its own forms, and no language stands in for another.
export function packFormsOf(entry: Entry, locale: string): EntryForms {
  const own = entry.variants?.find(({ source }) => source === entry.sources?.[0]?.source) ?? entry;
  const language = locale.split('-')[0]!;

  return {
    wordForms: own.wordForms?.[locale] ?? own.wordForms?.[language],
    listForms: own.listForms?.[locale] ?? own.listForms?.[language],
  };
}
