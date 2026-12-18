import { LinkKind } from './link-kind';
import { linkStopWords } from './link-stop-words';
import { isNpc, type LinkTarget } from './link-target';

export type LinkMatch = { start: number; end: number; target: LinkTarget };

export type LinkMatcher = (text: string) => LinkMatch[];

const minimumLength = 4;
const wordStart = /(?<![\p{L}\p{N}])\S/gu;

function firstNameOf(target: LinkTarget): string[] {
  const first = target.name.split(' ')[0]!;
  const hasFirstName = target.kind === LinkKind.Character || isNpc(target);

  return hasFirstName && first.length > minimumLength && !first.startsWith('Der') ? [first] : [];
}

export function createLinkMatcher(targets: readonly LinkTarget[]): LinkMatcher {
  const byName = new Map<string, LinkTarget>();

  for (const target of targets) {
    for (const name of [target.name, ...target.aliases, ...firstNameOf(target)]) {
      if (name.length >= minimumLength && !linkStopWords.has(name) && !byName.has(name)) {
        byName.set(name, target);
      }
    }
  }

  const byPrefix = new Map<string, string[]>();
  for (const name of [...byName.keys()].sort((left, right) => right.length - left.length)) {
    const prefix = name.slice(0, minimumLength);
    byPrefix.set(prefix, [...(byPrefix.get(prefix) ?? []), name]);
  }

  return (text) => {
    const ending = /(?:s|es|e|en|n)?(?![\p{L}\p{N}])/uy;
    const matches: LinkMatch[] = [];
    let last = 0;

    for (const { index: start } of text.matchAll(wordStart)) {
      const names = start < last ? undefined : byPrefix.get(text.slice(start, start + minimumLength));

      for (const name of names ?? []) {
        ending.lastIndex = start + name.length;
        if (text.startsWith(name, start) && ending.test(text)) {
          last = Math.max(ending.lastIndex, start + name.length);
          matches.push({ start, end: last, target: byName.get(name)! });
          break;
        }
      }
    }
    return matches;
  };
}
