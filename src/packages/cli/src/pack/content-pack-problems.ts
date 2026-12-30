import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { LocalDate } from '@js-joda/core';

import { headingSlugs } from '@lorewyrm/markdown-headings';
import {
  type BookContent,
  type BookSection,
  type ContentPack,
  type ContentPackManifest,
  contentsErrors,
  type Entry,
  entryFacetErrors,
  isEntryId,
  type LocalizedText,
  rollTableErrors,
} from '@lorewyrm/plugin-api';

import { displayPath } from '../read-json.ts';
import { schemaErrors } from '../schema-errors.ts';
import { replacementProblems } from './replacement-problems.ts';

const maxImageBytes = 2 * 1024 * 1024;
const markdownTarget = /(!?)\[[^\]]*\]\(\s*<?([^)\s>]+)/g;

export function contentPackProblems(directory: string): string[] {
  const packFile = join(directory, 'pack.json');
  if (!existsSync(packFile)) {
    return [`${packFile} does not exist`];
  }

  let pack: unknown;
  try {
    pack = JSON.parse(readFileSync(packFile, 'utf8'));
  } catch (error) {
    return [`pack.json is no valid JSON (${(error as Error).message})`];
  }

  const errors = schemaErrors('ContentPack', pack);
  if (errors.length > 0) {
    return errors.slice(0, 50);
  }

  const { manifest, entries, books } = pack as ContentPack;
  const problems: string[] = [];
  const sources = new Set(manifest.sources.map((source) => source.id));
  const seen = new Set<string>();

  for (const entry of entries) {
    const where = entry.id;
    if (!entry.id.startsWith(`${manifest.system}:`)) {
      problems.push(`${where}: the id must start with ${manifest.system}:`);
    }
    if (entry.id.split(':')[1] !== entry.type) {
      problems.push(`${where}: the id must contain its type ${entry.type}`);
    }
    if (seen.has(entry.id)) {
      problems.push(`${where}: duplicate id`);
    }
    seen.add(entry.id);

    if (!entry.sources) {
      problems.push(`${where}: an entry of a content pack needs sources`);
    }
    for (const source of [...(entry.sources ?? []), ...(entry.variants ?? [])].map((item) => item.source)) {
      if (!sources.has(source)) {
        problems.push(`${where}: the source ${source} is not declared in the manifest`);
      }
    }

    for (const language of manifest.languages) {
      if (entry.untranslated?.includes(language)) {
        continue;
      }
      problems.push(...missingLanguage(entry, language));
    }

    if (entry.image) {
      problems.push(...imageProblems(directory, where, entry.image.file));
    }
  }

  for (const { id, published, cover } of manifest.sources) {
    if (cover) {
      problems.push(...imageProblems(directory, `the source ${id}`, cover));
    }
    if (published && !isPublicationDate(published)) {
      problems.push(`the source ${id}: published '${published}' is no date`);
    }
  }

  problems.push(...replacementProblems([{ name: manifest.id, entries }]));
  problems.push(...contentsErrors(entries));
  problems.push(...rollTableErrors(entries));

  const facets = (manifest.facets ?? []).map((facet) => `${facet.type}.${facet.key}`);
  for (const facet of duplicates(facets)) {
    problems.push(`the facet ${facet} is declared twice`);
  }
  problems.push(...entryFacetErrors(manifest.facets ?? []));
  problems.push(...valueNameProblems(manifest.values ?? {}, manifest.languages));

  for (const source of duplicates((books ?? []).map((book) => book.source))) {
    problems.push(`${source}: the book is in the pack twice`);
  }
  for (const book of books ?? []) {
    if (!sources.has(book.source)) {
      problems.push(`${book.source}: the source ${book.source} is not declared in the manifest`);
    }
    problems.push(...bookProblems(directory, book, manifest));
  }

  return problems;
}

function valueNameProblems(values: NonNullable<ContentPackManifest['values']>, languages: string[]): string[] {
  return Object.entries(values).flatMap(([key, { label }]) =>
    languages
      .filter((language) => !(label as Record<string, string>)[language]?.trim())
      .map((language) => `the value ${key}: the name has no ${language} text`),
  );
}

function isPublicationDate(text: string): boolean {
  try {
    LocalDate.parse(text.length === 'yyyy-MM'.length ? `${text}-01` : text);
    return true;
  } catch {
    return false;
  }
}

function bookProblems(directory: string, book: BookContent, manifest: ContentPackManifest): string[] {
  const { languages } = manifest;
  const problems: string[] = [];
  const chapters = book.chapters.map((chapter) => chapter.id);
  for (const chapter of duplicates(chapters)) {
    problems.push(`${book.source}:${chapter}: duplicate chapter`);
  }

  const sections = book.chapters.flatMap((chapter) => chapter.sections.map((section) => `${chapter.id}/${section.id}`));
  for (const section of duplicates(sections)) {
    problems.push(`${book.source}:${section}: duplicate section`);
  }

  const headingProblem = headingCheck(book, manifest.originalLanguage);
  for (const chapter of book.chapters) {
    for (const section of chapter.sections) {
      const where = `${book.source}:${chapter.id}/${section.id}`;
      for (const language of languages.filter((candidate) => !section.untranslated?.includes(candidate))) {
        if (!(section.title as Record<string, string>)[language]) {
          problems.push(`${where}: the title has no ${language} text`);
        }
        if (!(section.text as Record<string, string>)[language]) {
          problems.push(`${where}: the text has no ${language} text`);
        }
      }
      problems.push(...targetProblems(directory, where, section, new Set(sections), headingProblem));
    }
  }
  return problems;
}

type HeadingProblem = (path: string, language: string, slug: string) => string | null;

// The language of the text the reader shows without the heading, or null when it has it.
function headingCheck(book: BookContent, originalLanguage: string): HeadingProblem {
  const texts = new Map(
    book.chapters.flatMap((chapter) =>
      chapter.sections.map((section) => [`${chapter.id}/${section.id}`, section.text as Record<string, string>]),
    ),
  );
  const slugs = new Map<string, string[]>();

  return (path, language, slug) => {
    const text = texts.get(path)!;
    const filled = Object.keys(text).filter((candidate) => text[candidate]!.trim());
    const shown =
      [language, language.split('-')[0]!, originalLanguage, 'en'].find((candidate) => filled.includes(candidate)) ??
      filled.sort()[0]!;
    const key = `${path} ${shown}`;
    const found = slugs.get(key) ?? headingSlugs(text[shown] ?? '');
    slugs.set(key, found);
    return slug && found.includes(slug) ? null : shown;
  };
}

function decoded(slug: string): string {
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
}

function targetProblems(
  directory: string,
  where: string,
  section: BookSection,
  sections: Set<string>,
  headingProblem: HeadingProblem,
): string[] {
  const targets = Object.entries(section.text as Record<string, string>).flatMap(([language, text]) =>
    [...text.matchAll(markdownTarget)].map((match) => ({ language, target: `${match[1]}${match[2]}` })),
  );
  const images = new Set(targets.map(({ target }) => target).filter((target) => target.startsWith('!')));
  const problems = targets.flatMap(({ language, target }) => {
    if (target.startsWith('entry:') && !isEntryId(target.slice('entry:'.length))) {
      return [`${where}: ${target} is no link to a compendium entry`];
    }
    if (!target.startsWith('section:')) {
      return [];
    }

    const [path = '', ...rest] = target.slice('section:'.length).split('#');
    if (!sections.has(path)) {
      return [`${where}: ${target} links to no section of the book`];
    }
    const checked = rest.length > 0 ? headingProblem(path, language, decoded(rest.join('#'))) : null;
    return checked ? [`${where}: ${target} links to no heading of the '${checked}' text of the section`] : [];
  });

  return [
    ...[...images].flatMap((target) =>
      target.startsWith('!images/')
        ? imageProblems(directory, where, target.slice('!images/'.length))
        : [`${where}: the image ${target.slice(1)} must be a file in images/`],
    ),
    ...new Set(problems),
  ];
}

function imageProblems(directory: string, where: string, image: string): string[] {
  const file = join(directory, 'images', image);
  if (!existsSync(file)) {
    return [`${where}: the image ${image} is missing`];
  }
  return readFileSync(file).length > maxImageBytes ? [`${where}: the image ${image} is larger than 2 MB`] : [];
}

function duplicates(values: string[]): string[] {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))];
}

function missingLanguage(entry: Entry, language: string): string[] {
  const missing = (text: LocalizedText | undefined) =>
    text !== undefined && !(text as Record<string, string>)[language];
  return [
    ...(missing(entry.name) ? [`${entry.id}: the name has no ${language} text`] : []),
    ...(missing(entry.description) ? [`${entry.id}: the description has no ${language} text`] : []),
    ...(missing(entry.summary) ? [`${entry.id}: the summary has no ${language} text`] : []),
  ];
}

export function invalidContentPack(directory: string, problems: readonly string[]): Error {
  return new Error(
    `The content pack in ${displayPath(directory)} is invalid:\n${problems.map((problem) => `- ${problem}`).join('\n')}`,
  );
}

export function requireValidContentPack(directory: string): void {
  const problems = contentPackProblems(directory);
  if (problems.length > 0) {
    throw invalidContentPack(directory, problems);
  }
}
