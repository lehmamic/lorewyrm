import { byEntryId } from '../compendium/by-entry-id';
import { canLinkInScope, LinkScopeKind } from './can-link';
import { type EntryRef, entryRefKey } from './entry-ref';
import { createLinkMatcher, createTermListMatcher, type LinkMatcher } from './link-matcher';
import { byPriority, type CompendiumTypeOrder, type LinkTarget } from './link-target';

export type LinkIndex = {
  campaignId: string | null;
  worldId: string | null;
  targets: readonly LinkTarget[];
  isCompendiumMissing: boolean;
  find: (reference: EntryRef) => LinkTarget | null;
  matcherFor: (scope: LinkScopeKind, textLanguage?: string | null) => LinkMatcher;
  listMatcherFor: (scope: LinkScopeKind, textLanguage?: string | null) => LinkMatcher;
};

export type LinkIndexSource = {
  campaignId: string | null;
  worldId: string | null;
  targets: readonly LinkTarget[];
  types: CompendiumTypeOrder;
  // While its names are loading, and when that failed
  isCompendiumMissing?: boolean;
  // The language of the reader
  locale: string;
};

export function createLinkIndex({
  campaignId,
  worldId,
  targets: source,
  types,
  isCompendiumMissing = false,
  locale,
}: LinkIndexSource): LinkIndex {
  const targets = byPriority(source, types);
  const byKey = byEntryId(targets, (target) => ({
    id: entryRefKey(target),
    replacedIds: target.replacedIds?.map((id) => entryRefKey({ kind: target.kind, id })),
  }));
  const matchers = new Map<string, { text: LinkMatcher; list: LinkMatcher }>();
  const matchersFor = (scope: LinkScopeKind, textLanguage: string | null = null) => {
    const key = `${scope}:${textLanguage ?? ''}`;
    let found = matchers.get(key);
    if (!found) {
      const reading = { text: textLanguage, reader: locale };
      const linkable = targets.filter((target) => canLinkInScope(target, scope));
      const text = createLinkMatcher(linkable, reading);
      found = { text, list: createTermListMatcher(linkable, reading, text) };
      matchers.set(key, found);
    }
    return found;
  };

  return {
    campaignId,
    worldId,
    targets,
    isCompendiumMissing,
    find: (reference) => byKey.get(entryRefKey(reference)) ?? null,
    matcherFor: (scope, textLanguage) => matchersFor(scope, textLanguage).text,
    listMatcherFor: (scope, textLanguage) => matchersFor(scope, textLanguage).list,
  };
}
