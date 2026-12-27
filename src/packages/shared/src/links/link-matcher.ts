import { LinkKind } from './link-kind';
import { linkStopWords } from './link-stop-words';
import { isNpc, type LinkTarget } from './link-target';

export type LinkMatch = { start: number; end: number; target: LinkTarget };

export type LinkMatcher = (text: string) => LinkMatch[];

const minimumLength = 4;
const wordStart = /(?<![\p{L}\p{N}])\S/gu;
const endings = ['', 's', 'es', 'e', 'en', 'n'];
const separators = [',', '·'];

function firstNameOf(target: LinkTarget): string[] {
  const first = target.name.split(' ')[0]!;
  const hasFirstName = target.kind === LinkKind.Character || isNpc(target);

  return hasFirstName && first.length > minimumLength && !first.startsWith('Der') ? [first] : [];
}

export function createLinkMatcher(targets: readonly LinkTarget[]): LinkMatcher {
  const byName = new Map<string, LinkTarget>();
  const add = (name: string, target: LinkTarget) => {
    if (name.length >= minimumLength && !linkStopWords.has(name) && !byName.has(name)) {
      byName.set(name, target);
    }
  };

  for (const target of targets) {
    [target.name, ...target.aliases, ...firstNameOf(target)].forEach((name) => add(name, target));
  }

  const names = new Set(byName.keys());
  const isNameWithEnding = (form: string) =>
    endings.some((ending) => form.endsWith(ending) && names.has(form.slice(0, form.length - ending.length)));

  for (const target of targets) {
    (target.wordForms ?? []).filter((form) => !isNameWithEnding(form)).forEach((form) => add(form, target));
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

type ListItem = { start: number; term: string };

function listItemOf(list: string, from: number, to: number, bracket: number | null): ListItem {
  const raw = list.slice(from, to);
  const text = raw.trim();
  const start = from + raw.indexOf(text);
  const term = bracket !== null && text.endsWith(')') ? list.slice(start, bracket).trimEnd() : text;

  return { start, term };
}

function listItems(list: string): ListItem[] {
  const items: ListItem[] = [];
  let depth = 0;
  let from = 0;
  let bracket: number | null = null;

  for (let at = 0; at <= list.length; at += 1) {
    const character = list[at];

    if (character === '(') {
      bracket ??= at;
      depth += 1;
    } else if (character === ')') {
      depth = Math.max(depth - 1, 0);
    } else if (character === undefined || (depth === 0 && separators.includes(character))) {
      items.push(listItemOf(list, from, at, bracket));
      from = at + 1;
      bracket = null;
    }
  }
  return items;
}

// Why: a short name such as "Light" is a term in a list of properties and a common word in a sentence.
export function createTermListMatcher(targets: readonly LinkTarget[], matchText: LinkMatcher): LinkMatcher {
  const byTerm = new Map<string, LinkTarget>();

  for (const target of targets) {
    for (const form of target.listForms ?? []) {
      if (!byTerm.has(form)) {
        byTerm.set(form, target);
      }
    }
  }

  return (list) => {
    const terms = listItems(list).flatMap(({ start, term }) => {
      const target = byTerm.get(term);
      return target ? [{ start, end: start + term.length, target }] : [];
    });
    const others = matchText(list).filter(({ start, end }) =>
      terms.every((term) => end <= term.start || start >= term.end),
    );

    return [...terms, ...others].sort((left, right) => left.start - right.start);
  };
}
