import type { Entry, LocalizedText, PluginPack } from '@lorewyrm/plugin-api';

import { LinkKind } from './link-kind';
import type { LinkTarget, LinkText } from './link-target';

type LoadedCompendiumTarget = {
  readonly entryId: string;
  readonly replacedIds: readonly string[];
  readonly type: string;
  readonly name: string;
  readonly texts?: readonly LinkText[];
};

export function compendiumTargetsOf(loaded: readonly LoadedCompendiumTarget[], pack: PluginPack | null): LinkTarget[] {
  const definitions = new Map(pack?.entryTypes?.map((definition) => [definition.type, definition]));

  return loaded.map(({ entryId, replacedIds, type, name, texts }) => ({
    kind: LinkKind.Compendium,
    id: entryId,
    replacedIds,
    name,
    aliases: [],
    texts,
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

// Why: like the server, a variant of the first source brings only its own forms.
export function packTextsOf(name: LocalizedText, entry: Entry | undefined): LinkText[] {
  const names = new Map(Object.entries(name));
  const { wordForms, listForms } =
    entry?.variants?.find(({ source }) => source === entry.sources?.[0]?.source) ?? entry ?? {};
  const languages = new Set([...names.keys(), ...Object.keys(wordForms ?? {}), ...Object.keys(listForms ?? {})]);

  return [...languages].map((language) => ({
    language,
    name: names.get(language) ?? null,
    wordForms: wordForms?.[language],
    listForms: listForms?.[language],
  }));
}
