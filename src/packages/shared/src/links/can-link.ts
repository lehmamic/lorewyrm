import { type EntryRef, entryRefKey } from './entry-ref';
import { LinkKind } from './link-kind';
import type { LinkTarget } from './link-target';

export const LinkScopeKind = {
  Campaign: 'campaign' as LinkScopeKind,
  World: 'world' as LinkScopeKind,
  Compendium: 'compendium' as LinkScopeKind,
  None: 'none' as LinkScopeKind,
};
export type LinkScopeKind = 'campaign' | 'world' | 'compendium' | 'none';

export type LinkRules = { scope: LinkScopeKind; self: EntryRef | null };

export function canLinkInScope(target: LinkTarget, scope: LinkScopeKind): boolean {
  switch (scope) {
    case LinkScopeKind.Campaign:
      return true;
    case LinkScopeKind.World:
      return target.kind === LinkKind.Article && !target.isCampaignArticle;
    case LinkScopeKind.Compendium:
      return target.kind === LinkKind.Compendium;
    default:
      return false;
  }
}

export function canLink(target: LinkTarget, { scope, self }: LinkRules): boolean {
  return canLinkInScope(target, scope) && (self === null || entryRefKey(self) !== entryRefKey(target));
}

export function canFollow(target: LinkTarget, rules: LinkRules): boolean {
  const scope = rules.scope === LinkScopeKind.Compendium ? LinkScopeKind.Campaign : rules.scope;

  return canLink(target, { ...rules, scope });
}
