import type { EntryTypeDefinition } from '@lorewyrm/plugin-api';

import { isCampaignNpc } from '../articles/article-category';
import type { EntryRef } from './entry-ref';
import { LinkKind } from './link-kind';

export type LinkText = {
  language: string;
  name?: string | null;
  aliases?: readonly string[];
  wordForms?: readonly string[];
  listForms?: readonly string[];
};

export type LinkTarget = EntryRef & {
  name: string;
  aliases: readonly string[];
  // Every language, also the shown one. Without any the name belongs to every language, like that of a character.
  texts?: readonly LinkText[];
  category: string | null;
  typeDefinition?: EntryTypeDefinition | null;
  isCampaignArticle: boolean;
  replacedIds?: readonly string[];
};

export type CompendiumTypeOrder = { loot: readonly string[]; statblock: readonly string[] };

export function isNpc(target: LinkTarget): boolean {
  return target.kind === LinkKind.Article && isCampaignNpc(target);
}

function rankOf(target: LinkTarget, types: CompendiumTypeOrder): number {
  if (isNpc(target)) {
    return 0;
  }
  switch (target.kind) {
    case LinkKind.Character:
      return 1;
    case LinkKind.Article:
      return target.isCampaignArticle ? 3 : 2;
    case LinkKind.Statblock:
      return 4;
    default:
      if (types.statblock.includes(target.category ?? '')) {
        return 7;
      }
      return types.loot.includes(target.category ?? '') ? 6 : 5;
  }
}

export function byPriority(targets: readonly LinkTarget[], types: CompendiumTypeOrder): LinkTarget[] {
  return targets
    .map((target) => ({ target, rank: rankOf(target, types) }))
    .sort((left, right) => left.rank - right.rank || (left.target.id < right.target.id ? -1 : 1))
    .map(({ target }) => target);
}
