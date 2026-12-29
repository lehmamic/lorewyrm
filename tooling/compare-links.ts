import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';

import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { runnerImport } from 'vite';

import type { Entry, PluginPack } from '../src/packages/plugin-api/src/index.ts';
import type { LinkTarget } from '../src/packages/shared/src/links/link-target.ts';

const links = resolve(import.meta.dirname, '../src/packages/shared/src/links');
const usage =
  'Usage: npm run links:compare -- --locale <de|en> [--compare <forms|languages>] [--quiet] <pack.json>... <folder of texts>...';
const notText = new Set(['id', 'wordForms', 'listForms']);
const localeKey = /^[a-z]{2}(-[A-Z]{2})?$/;

// Why: the app's sources import without file endings, which only Vite resolves.
async function load<T>(file: string): Promise<T> {
  const { module } = await runnerImport<T>(join(links, file), { configFile: false, logLevel: 'error' });
  return module;
}

export type Text = { file: string; text: string };

export type Comparison = 'forms' | 'languages';

const comparisons: Record<Comparison, string> = { forms: 'word forms', languages: 'other languages' };

export type LinkChange = { word: string; before: string | null; after: string | null; count: number; file: string };

export type LinkComparison = {
  compared: Comparison;
  texts: number;
  before: number;
  after: number;
  changes: LinkChange[];
};

type Link = { word: string; id: string };

type Node = { type: string; url?: string; data?: Record<string, unknown>; children?: Node[]; value?: string };

function filesUnder(path: string): string[] {
  return statSync(path).isDirectory()
    ? readdirSync(path)
        .sort()
        .flatMap((name) => filesUnder(join(path, name)))
    : [path];
}

function stringsOf(value: unknown, locale: string): string[] {
  if (typeof value === 'string') {
    return [value];
  }
  if (value === null || typeof value !== 'object') {
    return [];
  }
  const entries = Object.entries(value);
  if (!Array.isArray(value) && 'en' in value && entries.every(([key]) => localeKey.test(key))) {
    return stringsOf((value as Record<string, unknown>)[locale], locale);
  }
  return entries.flatMap(([key, item]) => (notText.has(key) ? [] : stringsOf(item, locale)));
}

export function textsIn(folder: string, locale: string): Text[] {
  return filesUnder(folder).flatMap((path) => {
    const file = relative(folder, path);
    if (path.endsWith('.md')) {
      return [{ file, text: readFileSync(path, 'utf8') }];
    }
    return path.endsWith('.json')
      ? stringsOf(JSON.parse(readFileSync(path, 'utf8')), locale).map((text) => ({ file, text }))
      : [];
  });
}

export async function compareLinks(
  packs: readonly PluginPack[],
  texts: readonly Text[],
  locale: string,
  compared: Comparison,
): Promise<LinkComparison> {
  const { compendiumTargetsOf, packTextsOf } =
    await load<typeof import('../src/packages/shared/src/links/compendium-targets.ts')>('compendium-targets.ts');
  const { createLinkIndex } =
    await load<typeof import('../src/packages/shared/src/links/link-index.ts')>('link-index.ts');
  const { remarkAutoLink } =
    await load<typeof import('../src/packages/shared/src/links/remark-auto-link.ts')>('remark-auto-link.ts');

  const entries = new Map<string, Entry[]>();
  for (const entry of packs.flatMap((pack) => pack.entries)) {
    entries.set(entry.id, [...(entries.get(entry.id) ?? []), entry]);
  }
  const targets = compendiumTargetsOf(
    [...entries].map(([entryId, layers]) => {
      const entry = layers[0]!;
      const name = entry.name as Record<string, string>;
      return {
        entryId,
        replacedIds: layers.flatMap((layer) => layer.replaces ?? []),
        type: entry.type,
        name: name[locale] ?? name.en!,
        texts: layers.flatMap((layer) => packTextsOf(entry.name, layer)),
      };
    }),
    // Why: the names of entry types change no link.
    null,
  );
  const types = {
    loot: packs.flatMap((pack) => pack.loot?.entryTypes ?? []),
    statblock: packs.flatMap((pack) => pack.statblock?.entryTypes ?? []),
  };

  const linkerOf = (from: LinkTarget[]) => {
    const match = createLinkIndex({ campaignId: null, worldId: null, targets: from, types, locale }).matcherFor(
      'compendium',
      locale,
    );
    const link = remarkAutoLink({ match, rules: { scope: 'compendium', self: null } });

    return (text: string): Link[] => {
      const tree = unified().use(remarkParse).use(remarkGfm).parse(text) as unknown as Node;
      link(tree);
      const found: Link[] = [];
      const collect = (node: Node) => {
        if (node.type === 'link' && node.data && node.url) {
          found.push({ word: node.children![0]!.value!, id: decodeURIComponent(node.url.replace(/^ref:[^:]+:/, '')) });
        }
        node.children?.forEach(collect);
      };
      collect(tree);
      return found;
    };
  };

  const withoutCompared = ({ texts = [], ...target }: LinkTarget): LinkTarget => ({
    ...target,
    texts:
      compared === 'forms'
        ? texts.map(({ language, name }) => ({ language, name }))
        : texts.filter(({ language }) => language === locale),
  });
  const before = linkerOf(targets.map(withoutCompared));
  const after = linkerOf(targets);
  const changes = new Map<string, LinkChange>();
  const comparison = { compared, texts: texts.length, before: 0, after: 0 };

  for (const { file, text } of texts) {
    const old = before(text);
    const now = after(text);
    comparison.before += old.length;
    comparison.after += now.length;

    const gone = [...old];
    const added = now.filter(({ word, id }) => {
      const kept = gone.findIndex((link) => link.word === word && link.id === id);
      if (kept < 0) {
        return true;
      }
      gone.splice(kept, 1);
      return false;
    });
    const count = (word: string, from: string | null, to: string | null) => {
      const key = JSON.stringify([word, from, to]);
      const change = changes.get(key) ?? { word, before: from, after: to, count: 0, file };
      changes.set(key, { ...change, count: change.count + 1 });
    };
    for (const { word, id } of added) {
      const former = gone.findIndex((link) => link.word === word || link.id === id);
      const link = former < 0 ? null : gone.splice(former, 1)[0]!;
      count(link && link.word !== word ? `${link.word}" -> "${word}` : word, link?.id ?? null, id);
    }
    gone.forEach(({ word, id }) => count(word, id, null));
  }

  return { ...comparison, changes: [...changes.values()].sort((left, right) => (left.word < right.word ? -1 : 1)) };
}

const kinds = [
  { title: 'New', isKind: ({ before }: LinkChange) => before === null },
  { title: 'Gone', isKind: ({ after }: LinkChange) => after === null },
  { title: 'Moved', isKind: ({ before, after }: LinkChange) => before === after },
  {
    title: 'Changed',
    isKind: ({ before, after }: LinkChange) => before !== null && after !== null && before !== after,
  },
];

export function formatComparison(
  { compared, texts, before, after, changes }: LinkComparison,
  isQuiet: boolean,
): string {
  const total = (list: LinkChange[]) => list.reduce((sum, change) => sum + change.count, 0);
  const sections = kinds.map(({ title, isKind }) => ({ title, list: changes.filter(isKind) }));

  return [
    `${texts} texts, ${before} links without ${comparisons[compared]}, ${after} with them`,
    sections.map(({ title, list }) => `${title.toLowerCase()} ${total(list)}`).join(', '),
    ...(isQuiet
      ? []
      : sections.flatMap(({ title, list }) =>
          list.length === 0
            ? []
            : [
                `\n${title}:`,
                ...list.map(
                  (change) =>
                    `  ${change.count}x "${change.word}" ${[...new Set([change.before, change.after])].filter(Boolean).join(' -> ')} (${change.file})`,
                ),
              ],
        )),
  ].join('\n');
}

function isComparison(value: string): value is Comparison {
  return value in comparisons;
}

export async function runCompareLinks(args: string[]): Promise<string> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      locale: { type: 'string' },
      compare: { type: 'string', default: 'forms' },
      quiet: { type: 'boolean', default: false },
    },
  });
  const paths = positionals.map((path) => resolve(process.env.INIT_CWD ?? process.cwd(), path));
  const packFiles = paths.filter((path) => !statSync(path).isDirectory());
  const folders = paths.filter((path) => statSync(path).isDirectory());

  if (!values.locale || !isComparison(values.compare) || packFiles.length === 0 || folders.length === 0) {
    throw new Error(usage);
  }
  const packs = packFiles.map((path) => JSON.parse(readFileSync(path, 'utf8')) as PluginPack);
  const texts = folders.flatMap((folder) => textsIn(folder, values.locale!));

  return formatComparison(await compareLinks(packs, texts, values.locale, values.compare), values.quiet);
}

if (process.argv[1] === import.meta.filename) {
  try {
    console.log(await runCompareLinks(process.argv.slice(2)));
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
