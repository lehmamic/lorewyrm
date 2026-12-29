import { LinkKind } from './link-kind';
import { isLinkStopWord } from './link-stop-words';
import { isNpc, type LinkTarget, type LinkText } from './link-target';

export type LinkMatch = { start: number; end: number; target: LinkTarget };

export type LinkMatcher = (text: string) => LinkMatch[];

const minimumLength = 4;
const wordStart = /(?<![\p{L}\p{N}])\S/gu;
export const endings = ['', 's', 'es', 'e', 'en', 'n'];
const separators = [',', '·'];

// The language of the text, when it is known, and the one of its reader.
export type Reading = { text?: string | null; reader: string };

type NamesOfTarget = Omit<LinkText, 'language'> & { target: LinkTarget; language: string | null };

function baseLanguage(language: string): string {
  return language.split('-')[0]!;
}

// Why: everyone calls an article by the only name it has, whatever language that is written in.
function hasOneNameForAll({ kind, texts = [] }: LinkTarget): boolean {
  return texts.length === 0 || (texts.length === 1 && kind !== LinkKind.Compendium);
}

// The language of the text goes first, then that of the reader, then all others.
function namesByLanguage(targets: readonly LinkTarget[], { text, reader }: Reading): NamesOfTarget[][] {
  const preferred = [...new Set([text ?? reader, reader].map(baseLanguage))];
  const groups: NamesOfTarget[][] = [...preferred.map(() => []), []];

  for (const target of targets) {
    if (hasOneNameForAll(target)) {
      groups[0]!.push({ target, language: null, name: target.name, aliases: target.aliases });
      continue;
    }
    for (const names of target.texts ?? []) {
      const language = baseLanguage(names.language);
      const position = preferred.indexOf(language);
      groups[position < 0 ? preferred.length : position]!.push({ ...names, target, language });
    }
  }
  return groups;
}

function firstNameOf(target: LinkTarget, name: string): string[] {
  const first = name.split(' ')[0]!;
  const hasFirstName = target.kind === LinkKind.Character || isNpc(target);

  return hasFirstName && first.length > minimumLength && !first.startsWith('Der') ? [first] : [];
}

function namesOf({ target, name, aliases = [] }: NamesOfTarget): string[] {
  return name ? [name, ...aliases, ...firstNameOf(target, name)] : [...aliases];
}

export function createLinkMatcher(targets: readonly LinkTarget[], reading: Reading): LinkMatcher {
  const byName = new Map<string, LinkTarget>();
  const textLanguage = baseLanguage(reading.text ?? reading.reader);

  // Why: a name that comes later never takes what an earlier one already links, also not with an ending.
  const addAll = (group: readonly NamesOfTarget[], wordsOf: (names: NamesOfTarget) => readonly string[]) => {
    const taken = new Set(byName.keys());
    const isTaken = (word: string) =>
      endings.some((ending) => word.endsWith(ending) && taken.has(word.slice(0, word.length - ending.length)));

    for (const names of group) {
      for (const word of wordsOf(names)) {
        const isLinkable = word.length >= minimumLength && !isLinkStopWord(word, names.language, textLanguage);
        if (isLinkable && !byName.has(word) && !isTaken(word)) {
          byName.set(word, names.target);
        }
      }
    }
  };

  const [ofText = [], ...ofOthers] = namesByLanguage(targets, reading);
  addAll(ofText, namesOf);
  addAll(ofText, ({ wordForms = [] }) => wordForms);
  ofOthers.forEach((group) => addAll(group, namesOf));

  const byPrefix = new Map<string, string[]>();
  for (const name of [...byName.keys()].sort((left, right) => right.length - left.length)) {
    const prefix = name.slice(0, minimumLength);
    const names = byPrefix.get(prefix);
    if (names) {
      names.push(name);
    } else {
      byPrefix.set(prefix, [name]);
    }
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
export function createTermListMatcher(
  targets: readonly LinkTarget[],
  reading: Reading,
  matchText: LinkMatcher,
): LinkMatcher {
  const byTerm = new Map<string, LinkTarget>();
  const [ofText = []] = namesByLanguage(targets, reading);

  for (const { target, listForms = [] } of ofText) {
    for (const form of listForms) {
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
