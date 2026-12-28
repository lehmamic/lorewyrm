import { readdirSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';

import { parse } from 'yaml';

import { toArticleCategory } from './article-category.ts';
import type { ImportedArticleStatus } from './import-api.ts';
import { normalizeText, type SourceArticle, worldContentPath } from './source-article.ts';

export type WikiSource = {
  title: string | null;
  description: string | null;
  articles: SourceArticle[];
  warnings: string[];
};

const mappedFields = new Set(['title', 'aliases', 'description', 'category', 'status']);
const statuses: ReadonlyMap<string, ImportedArticleStatus> = new Map([
  ['draft', 'DRAFT'],
  ['stub', 'STUB'],
  ['ready', 'READY'],
  ['outdated', 'OUTDATED'],
  ['canon', 'DRAFT'],
  ['published', 'DRAFT'],
]);
const finishedStatuses = new Set(['canon', 'published']);
const seatCategories = new Set(['ORGANISATION', 'MILITARY', 'FORMATION']);

export function readWiki(folder: string): WikiSource {
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => file.endsWith('.md') && !file.endsWith('.en.md') && !posix.basename(file).startsWith('_'))
    .sort();
  if (files.length === 0) {
    throw new Error(`${folder} contains no articles.`);
  }

  const known = new Set(files);
  const problems: string[] = [];
  const warnings: string[] = [];
  const droppedFields = new Set<string>();
  const articles: SourceArticle[] = [];
  let finished = 0;
  let root: SourceArticle | null = null;

  for (const file of files) {
    const { fields, content } = readArticleFile(join(folder, file), file, problems);
    const name = text(fields['title']);
    const category = toArticleCategory(text(fields['category']) ?? '');
    const statusName = (text(fields['status']) ?? 'draft').toLowerCase();
    const status = statuses.get(statusName);
    if (!name) {
      problems.push(`${file}: the title is missing.`);
    }
    if (!category || category === 'SCENE') {
      problems.push(`${file}: the category "${text(fields['category']) ?? ''}" is not known.`);
    }
    if (!status) {
      problems.push(`${file}: the status "${statusName}" is not known.`);
    }
    if (!name || !category || !status) {
      continue;
    }

    if (finishedStatuses.has(statusName)) {
      finished += 1;
    }
    const hasSeat = seatCategories.has(category);
    const seat = hasSeat ? text(fields['seat']) : null;
    const seatFile = seat ? fileByName(files, seat) : null;
    if (seat && !seatFile) {
      warnings.push(`${file}: the seat "${seat}" was not found or is not unique.`);
    }
    for (const field of Object.keys(fields)) {
      if (!mappedFields.has(field) && !(field === 'seat' && hasSeat)) {
        droppedFields.add(field);
      }
    }

    const parent = parentFile(file, known);
    const article: SourceArticle = {
      key: keyOf(file),
      parentKey: parent && keyOf(parent),
      name,
      ...('aliases' in fields && { aliases: texts(fields['aliases']) }),
      category,
      status,
      summary: normalizeText(text(fields['description'])),
      content: normalizeText(content),
      references: hasSeat && (seatFile || !seat) ? [{ field: 'seat', targetKey: seatFile && keyOf(seatFile) }] : [],
      order: null,
      path: worldContentPath + file,
    };
    articles.push(article);
    if (file === 'index.md') {
      root = article;
    }
  }

  if (problems.length > 0) {
    throw new Error(`The wiki in ${folder} is invalid:\n${problems.map((problem) => `- ${problem}`).join('\n')}`);
  }
  if (finished > 0) {
    warnings.push(
      `${finished} articles are canon or published in the source. The import never publishes: new ones become drafts, existing ones keep their status.`,
    );
  }
  if (droppedFields.size > 0) {
    warnings.push(`These fields have no counterpart and were left out: ${[...droppedFields].sort().join(', ')}.`);
  }
  return { title: root?.name ?? null, description: root?.summary ?? null, articles, warnings };
}

function readArticleFile(
  file: string,
  name: string,
  problems: string[],
): { fields: Record<string, unknown>; content: string } {
  const source = readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  const match = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(source);
  if (!match) {
    return { fields: {}, content: source };
  }

  let fields: unknown = null;
  try {
    fields = parse(match[1]!);
  } catch (error) {
    problems.push(`${name}: ${(error as Error).message.split('\n')[0]}`);
  }
  return {
    fields: fields && typeof fields === 'object' ? (fields as Record<string, unknown>) : {},
    content: source.slice(match[0].length),
  };
}

function text(value: unknown): string | null {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() || null : null;
}

function texts(value: unknown): string[] {
  const values: unknown[] = Array.isArray(value) ? value : [value];
  return [...new Set(values.flatMap((entry) => text(entry) ?? []))];
}

function keyOf(file: string): string {
  return `world/${file.slice(0, -'.md'.length)}`;
}

function parentFile(file: string, known: ReadonlySet<string>): string | null {
  let folder = posix.dirname(file);
  if (posix.basename(file) === 'index.md') {
    folder = posix.dirname(folder);
  }
  for (; folder !== '.'; folder = posix.dirname(folder)) {
    const index = `${folder}/index.md`;
    if (known.has(index)) {
      return index;
    }
  }
  return null;
}

function fileByName(files: readonly string[], name: string): string | null {
  const matches = files.filter(
    (file) => `/${file}`.endsWith(`/${name}.md`) || `/${file}`.endsWith(`/${name}/index.md`),
  );
  return matches.length === 1 ? matches[0]! : null;
}
