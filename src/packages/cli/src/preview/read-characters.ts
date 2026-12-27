import { basename, extname } from 'node:path';

import { type CharacterDraft, type Entry, type GoldenCase, withoutReplacedIds } from '@lorewyrm/plugin-api';
import { readCharacterSnapshots } from '@lorewyrm/plugin-api/testing';
import type { PreviewCharacter, PreviewDraftFile } from '@lorewyrm/plugin-preview/protocol';

import { displayPath, readJson } from '../read-json.ts';
import { schemaErrors } from '../schema-errors.ts';
import { printable } from './printable.ts';

const releaseVersion = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const maxIdLength = 60;

type Candidate = { label: string; draft: unknown; fromVersion: string | null };

export type CharacterFile = { draft: CharacterDraft; open?: PreviewCharacter['open'] };

function requireCharacter(file: string, draft: unknown, system: string | undefined, part = ''): CharacterDraft {
  const errors = schemaErrors('CharacterDraft', draft);
  if (errors.length > 0) {
    throw new Error(`${displayPath(file)}${part} does not match the schema CharacterDraft:\n  ${errors.join('\n  ')}`);
  }
  const character = draft as CharacterDraft;
  if (system !== undefined && character.systemId !== system) {
    throw new Error(
      `${displayPath(file)}${part}: the character belongs to ${character.systemId}, the plugin is ${system}.`,
    );
  }
  return character;
}

// A file holds a character, or a character in an open workflow (PreviewDraftFile).
export function readCharacterFile(file: string, system: string | undefined): CharacterFile {
  const content = readJson<unknown>(file);
  if (typeof content !== 'object' || content === null || !('workflow' in content)) {
    return { draft: requireCharacter(file, content, system) };
  }
  const { workflow, step, name, character, finished } = content as Partial<Record<keyof PreviewDraftFile, unknown>>;
  if (typeof workflow !== 'string' || [step, name].some((text) => text !== undefined && typeof text !== 'string')) {
    throw new Error(`${displayPath(file)}: workflow, step and name of a draft file are texts.`);
  }
  return {
    draft: requireCharacter(file, character, system, ', character'),
    open: {
      workflow,
      ...(typeof step === 'string' && { step }),
      ...(typeof name === 'string' && { name }),
      ...(finished !== undefined && { finished: requireCharacter(file, finished, system, ', finished') }),
    },
  };
}

export function characterOfFile(file: string, system: string, entries: readonly Entry[]): PreviewCharacter {
  const label = basename(file, extname(file));
  const { draft, open } = readCharacterFile(file, system);
  const [character] = identified([{ label, draft, fromVersion: null }], entries);
  if (!open) {
    return character!;
  }
  const finished = open.finished && (withoutReplacedIds(open.finished, replacedIds(entries)) as CharacterDraft);
  return { ...character!, open: { ...open, ...(finished && { finished }) } };
}

export function exampleCharacters(input: {
  directory: string;
  golden: readonly GoldenCase[];
  system: string;
  version: string;
  entries: readonly Entry[];
}): PreviewCharacter[] {
  const { directory, golden, system, version, entries } = input;
  const cases = golden
    .filter((testCase) => testCase.operation === 'deriveStats' && testCase.error === undefined)
    .map((testCase) => ({ label: testCase.name, draft: testCase.input, fromVersion: null }));
  const releases = readCharacterSnapshots(directory).filter((snapshot) => releaseVersion.test(snapshot.version));
  const newest = releases.at(-1)?.version;
  const snapshots = releases
    .filter((snapshot) => snapshot.version === newest)
    .map((snapshot) => ({
      label: `${snapshot.name} (${snapshot.version})`,
      draft: snapshot.character,
      fromVersion: isOlder(snapshot.version, version) ? snapshot.version : null,
    }));

  const usable = [...cases, ...snapshots].filter(({ label, draft }) => {
    const isUsable =
      schemaErrors('CharacterDraft', draft).length === 0 && (draft as CharacterDraft).systemId === system;
    if (!isUsable) {
      console.error(`The example "${printable(label, 100)}" is left out: it is no character of ${system}.`);
    }
    return isUsable;
  });
  return identified(usable as (Candidate & { draft: CharacterDraft })[], entries);
}

function identified(
  characters: (Candidate & { draft: CharacterDraft })[],
  entries: readonly Entry[],
): PreviewCharacter[] {
  const replaced = replacedIds(entries);
  const taken = new Set<string>();
  return characters.map(({ label, draft, fromVersion }) => {
    const slug = slugOf(label);
    let id = slug;
    for (let count = 2; taken.has(id); count += 1) {
      id = `${slug}-${count}`;
    }
    taken.add(id);
    return { id, label, draft: withoutReplacedIds(draft, replaced) as CharacterDraft, fromVersion };
  });
}

function slugOf(label: string): string {
  const slug = label
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, maxIdLength)
    .replace(/^-|-$/g, '');
  return slug || 'character';
}

function replacedIds(entries: readonly Entry[]): Map<string, string> {
  const existing = new Set<string>(entries.map(({ id }) => id));
  return new Map(
    entries.flatMap(({ id, replaces = [] }) =>
      replaces.filter((replaced) => !existing.has(replaced)).map((replaced) => [replaced, id] as const),
    ),
  );
}

function isOlder(version: string, than: string): boolean {
  return version.localeCompare(than.split(/[-+]/)[0]!, 'en', { numeric: true }) < 0;
}
