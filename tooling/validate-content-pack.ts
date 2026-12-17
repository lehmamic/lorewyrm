import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import type { ContentPack, Entry, LocalizedText } from '../src/packages/system-api/src/v1/schema-types.ts';
import { schemaErrors } from './system-api-schema.ts';

const maxImageBytes = 2 * 1024 * 1024;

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

  const { manifest, entries } = pack as ContentPack;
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
      const file = join(directory, 'images', entry.image.file);
      if (!existsSync(file)) {
        problems.push(`${where}: the image ${entry.image.file} is missing`);
      } else if (readFileSync(file).length > maxImageBytes) {
        problems.push(`${where}: the image ${entry.image.file} is larger than 2 MB`);
      }
    }
  }

  return problems;
}

function missingLanguage(entry: Entry, language: string): string[] {
  const missing = (text: LocalizedText | undefined) =>
    text !== undefined && !(text as Record<string, string>)[language];
  return [
    ...(missing(entry.name) ? [`${entry.id}: the name has no ${language} text`] : []),
    ...(missing(entry.description) ? [`${entry.id}: the description has no ${language} text`] : []),
  ];
}

if (process.argv[1] === import.meta.filename) {
  const directory = resolve(process.argv[2] ?? '.');
  const problems = contentPackProblems(directory);
  if (problems.length > 0) {
    console.error(
      `The content pack in ${directory} is invalid:\n${problems.map((problem) => `- ${problem}`).join('\n')}`,
    );
    process.exit(1);
  }
  console.log(`The content pack in ${directory} is valid.`);
}
