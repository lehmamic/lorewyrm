import { byEntryId } from '../compendium/by-entry-id';
import { canLinkInScope, LinkScopeKind } from './can-link';
import { type EntryRef, entryRefKey } from './entry-ref';
import { createLinkMatcher, createTermListMatcher, type LinkMatcher } from './link-matcher';
import { byPriority, type CompendiumTypeOrder, type LinkTarget } from './link-target';

export type LinkIndex = {
  campaignId: string | null;
  worldId: string | null;
  targets: readonly LinkTarget[];
  find: (reference: EntryRef) => LinkTarget | null;
  matcherFor: (scope: LinkScopeKind) => LinkMatcher;
  listMatcherFor: (scope: LinkScopeKind) => LinkMatcher;
};

export type LinkIndexSource = {
  campaignId: string | null;
  worldId: string | null;
  targets: readonly LinkTarget[];
  types: CompendiumTypeOrder;
};

export function createLinkIndex({ campaignId, worldId, targets: source, types }: LinkIndexSource): LinkIndex {
  const targets = byPriority(source, types);
  const byKey = byEntryId(targets, (target) => ({
    id: entryRefKey(target),
    replacedIds: target.replacedIds?.map((id) => entryRefKey({ kind: target.kind, id })),
  }));
  const matchers = new Map<LinkScopeKind, { text: LinkMatcher; list: LinkMatcher }>();
  const matchersFor = (scope: LinkScopeKind) => {
    const linkable = () => targets.filter((target) => canLinkInScope(target, scope));
    let found = matchers.get(scope);
    if (!found) {
      const text = createLinkMatcher(linkable());
      found = { text, list: createTermListMatcher(linkable(), text) };
      matchers.set(scope, found);
    }
    return found;
  };

  return {
    campaignId,
    worldId,
    targets,
    find: (reference) => byKey.get(entryRefKey(reference)) ?? null,
    matcherFor: (scope) => matchersFor(scope).text,
    listMatcherFor: (scope) => matchersFor(scope).list,
  };
}
