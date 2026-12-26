import { canLink, type LinkRules } from './can-link';
import { entryRefKey } from './entry-ref';
import type { LinkMatcher } from './link-matcher';
import type { LinkTarget } from './link-target';

export type LinkedPart = { text: string; target: LinkTarget | null };

export type AutoLinkOptions = { match: LinkMatcher; rules: LinkRules };

export function linkedParts(text: string, { match, rules }: AutoLinkOptions, mentioned: Set<string>): LinkedPart[] {
  const parts: LinkedPart[] = [];
  let last = 0;

  for (const { start, end, target } of match(text)) {
    const isMentioned = [target.id, ...(target.replacedIds ?? [])].some((id) =>
      mentioned.has(entryRefKey({ kind: target.kind, id })),
    );

    if (isMentioned || !canLink(target, rules)) {
      continue;
    }
    mentioned.add(entryRefKey(target));
    parts.push({ text: text.slice(last, start), target: null }, { text: text.slice(start, end), target });
    last = end;
  }
  return [...parts, { text: text.slice(last), target: null }].filter((part) => part.text !== '');
}
