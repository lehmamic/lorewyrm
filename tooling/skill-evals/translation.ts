import { isDeepStrictEqual } from 'node:util';

import type { ToolCall } from './cases.ts';

type Link = { target: { id: string } };
type NpcTexts = Record<
  'appearance' | 'background' | 'motivation' | 'relationships' | 'rumours' | 'secret',
  string | null
>;
export type SavedArticle = {
  name: string;
  aliases: string[];
  category: string;
  parentId: string | null;
  status: string;
  summary: string | null;
  content: string | null;
  role: string | null;
  references: (Link & { field: string })[];
  transitions: (Link & { condition: string | null })[];
  npc: (NpcTexts & { statblock: unknown; loot: unknown }) | null;
  language: string;
};

const npcFields = ['appearance', 'background', 'motivation', 'relationships', 'rumours', 'secret'] as const;

const textsOf = ({ name, summary, role, content, npc }: SavedArticle): [string, string][] =>
  [
    ['name', name],
    ['summary', summary],
    ['role', role],
    ['content', content],
    ...npcFields.map((field) => [field, npc?.[field]]),
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));

const linkPattern = /\]\(([^)\s]+)\)/g;
const linksOf = (text: string) => [...text.matchAll(linkPattern)].map(([, address]) => address).sort();

// 2W6 and 2d6, 1,5 and 1.5, and 1.200 and 1,200 are the same value in the two languages
const valuesOf = (text: string) =>
  (text.replaceAll(linkPattern, ']').match(/\d+(?:[.,]\d+)*(?:[dDwW]\d+)?/g) ?? [])
    .map((value) => value.toLowerCase().replace('w', 'd').replaceAll(',', '.'))
    .sort();

const blockKinds: [RegExp, (match: RegExpExecArray) => string][] = [
  [/^(#{1,6}) /, ([, level]) => `h${level!.length}`],
  [/^\s*[-*+] /, () => 'item'],
  [/^\s*\d+[.)] /, () => 'number'],
  [/^\s*\|/, () => 'row'],
  [/^\s*>/, () => 'quote'],
  [/\S/, () => 'text'],
];
const formOf = (text: string) =>
  text
    .split('\n')
    .flatMap((line) => {
      const kind = blockKinds.find(([pattern]) => pattern.test(line));
      return kind ? [kind[1](kind[0].exec(line)!)] : [];
    })
    .join(' ');

function changesOf(before: SavedArticle, after: SavedArticle): string[] {
  const kept = (article: SavedArticle) => ({
    ...Object.fromEntries(textsOf(article)),
    language: article.language,
    aliases: article.aliases,
    category: article.category,
    parent: article.parentId,
    status: article.status,
    references: article.references.map(({ field, target }) => `${field} ${target.id}`),
    transitions: article.transitions.map(({ target, condition }) => `${target.id} ${condition}`),
    statblock: article.npc?.statblock,
    loot: article.npc?.loot,
  });
  const [old, now]: Record<string, unknown>[] = [kept(before), kept(after)];
  return [...new Set([...Object.keys(old!), ...Object.keys(now!)])]
    .filter((field) => !isDeepStrictEqual(old![field], now![field]))
    .map((field) => `${field} of the source changed`);
}

function differencesOf(source: SavedArticle, translation: SavedArticle): string[] {
  const translated = new Map(textsOf(translation));
  const written = new Map(textsOf(source));
  const extra = [...translated.keys()].filter((field) => !written.has(field)).map((field) => `${field} is new`);
  const aliases = source.aliases.length === translation.aliases.length ? [] : ['aliases differ in number'];
  const fields = [...written].flatMap(([field, text]) => {
    const other = translated.get(field);
    if (!other) {
      return [`${field} is missing`];
    }
    return (
      [
        ['values', valuesOf],
        ['links', linksOf],
        ['form', formOf],
      ] as const
    ).flatMap(([what, read]) => {
      const [expected, found] = [String(read(text)), String(read(other))];
      return expected === found ? [] : [`${what} of ${field}: ${expected} became ${found}`];
    });
  });
  return [...fields, ...extra, ...aliases];
}

// What is wrong with a translation that was saved, compared with the source before and after
export function faultsOf(
  before: SavedArticle,
  after: SavedArticle,
  translation: SavedArticle,
  language: string,
): string[] {
  return translation.language === language
    ? [...changesOf(before, after), ...differencesOf(before, translation)]
    : [...changesOf(before, after), `there is no text in ${language}`];
}

// The articles that were saved without being read again since the save before
export function savedUnread(calls: ToolCall[]): string[] {
  const read = new Set<string>();
  const done = calls.filter(({ isError }) => !isError);
  return done.flatMap(({ name, input }) => {
    const { articleId = '' } = input as { articleId?: string };
    if (name === 'get_article') {
      read.add(articleId);
    }
    if (name !== 'update_article') {
      return [];
    }
    const isUnread = !read.has(articleId);
    read.clear();
    return isUnread ? [articleId] : [];
  });
}
