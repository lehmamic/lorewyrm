const entryScheme = 'entry:';

export function entryIdOfHref(href: string | undefined): string | null {
  return href?.startsWith(entryScheme) ? href.slice(entryScheme.length) : null;
}
