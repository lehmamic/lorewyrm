import { entryIdOfHref } from '../compendium/entry-link';
import { LinkKind, linkKinds } from './link-kind';

export type EntryRef = { kind: LinkKind; id: string };

const refScheme = 'ref:';
const articlePath = /^\/(?:campaigns\/[^/]+\/(?:articles|plan|npcs)|worlds\/[^/]+\/wiki)\/([^/?#]+)/;

function decode(text: string): string | null {
  try {
    return decodeURIComponent(text);
  } catch {
    return null;
  }
}

export function entryRefHref({ kind, id }: EntryRef): string {
  const encoded = encodeURIComponent(id).replaceAll('(', '%28').replaceAll(')', '%29');

  return `${refScheme}${kind}:${encoded}`;
}

export function isEntryRefHref(href: string | undefined): boolean {
  return href?.startsWith(refScheme) ?? false;
}

export function parseEntryRef(href: string | undefined): EntryRef | null {
  const entryId = entryIdOfHref(href);

  if (entryId) {
    return { kind: LinkKind.Compendium, id: entryId };
  }
  if (!href || !isEntryRefHref(href)) {
    return null;
  }

  const [, name, encoded] = /^([^:]*):(.+)$/.exec(href.slice(refScheme.length)) ?? [];
  const kind = linkKinds.find((candidate) => candidate === name);
  const id = encoded ? decode(encoded) : null;

  return kind && id ? { kind, id } : null;
}

export function mentionedEntry(href: string): EntryRef | null {
  const articleId = articlePath.exec(href)?.[1];
  const id = articleId ? decode(articleId) : null;

  return id ? { kind: LinkKind.Article, id } : parseEntryRef(href);
}

export function entryRefKey({ kind, id }: EntryRef): string {
  return `${kind}:${id}`;
}

export function parseEntryRefKey(key: string): EntryRef | null {
  const separator = key.indexOf(':');
  const kind = linkKinds.find((candidate) => candidate === key.slice(0, separator));
  const id = key.slice(separator + 1);

  return kind && id ? { kind, id } : null;
}

export function entryRefMarkdown(name: string, reference: EntryRef): string {
  return `[${name.replace(/[\\[\]]/g, '\\$&')}](${entryRefHref(reference)})`;
}
