import { cpSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { GoldenCase } from '@lorewyrm/plugin-api';

import { temporaryFolder, writeSnapshot } from '../test/fixtures.ts';
import { characterOfFile, exampleCharacters, readCharacterFile } from './read-characters.ts';

const mouse = { systemId: 'mausritter', values: {}, choices: {}, entries: [{ id: 'mausritter:item:old-torch' }] };
const torch = {
  id: 'mausritter:item:torch',
  type: 'item',
  name: { en: 'Torch' },
  replaces: ['mausritter:item:old-torch'],
};

function goldenCase(name: string, changes: Partial<GoldenCase> = {}): GoldenCase {
  return { name, operation: 'deriveStats', seed: 0, input: mouse, expected: {}, ...changes };
}

function examples(directory: string, golden: GoldenCase[] = [], version = '1.0.0') {
  return exampleCharacters({ directory, golden, system: 'mausritter', version, entries: [torch] });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('readCharacterFile', () => {
  const file = (content: string) => {
    const path = join(temporaryFolder(), 'hero.json');
    writeFileSync(path, content);
    return path;
  };

  it('refuses a missing file', () => {
    expect(() => readCharacterFile(resolve('no-such-file.json'), 'mausritter')).toThrow('does not exist');
  });

  it('refuses invalid JSON', () => {
    expect(() => readCharacterFile(file('{'), 'mausritter')).toThrow('is no valid JSON');
  });

  it('refuses a file that is no character', () => {
    expect(() => readCharacterFile(file('{"systemId":"mausritter"}'), 'mausritter')).toThrow(
      'does not match the schema CharacterDraft',
    );
  });

  it('refuses a character of another system', () => {
    expect(() => readCharacterFile(file(JSON.stringify(mouse)), 'cinder-watch')).toThrow(
      'the character belongs to mausritter, the plugin is cinder-watch',
    );
  });

  it('reads a draft file with the workflow it resumes', () => {
    const draft = { workflow: 'create', step: 'items', name: 'Pip', character: mouse, finished: mouse };

    const read = characterOfFile(file(JSON.stringify(draft)), 'mausritter', [torch]);

    expect(read.draft.entries).toEqual([{ id: 'mausritter:item:torch' }]);
    expect(read.open).toEqual({
      workflow: 'create',
      step: 'items',
      name: 'Pip',
      finished: { ...mouse, entries: [{ id: 'mausritter:item:torch' }] },
    });
  });

  it.each([
    [{ workflow: 'create' }, 'hero.json, character does not match the schema CharacterDraft'],
    [{ workflow: 'create', character: mouse, finished: {} }, 'hero.json, finished does not match the schema'],
    [{ workflow: 1, character: mouse }, 'workflow, step and name of a draft file are texts'],
    [{ workflow: 'create', character: { ...mouse, systemId: 'other' } }, 'character: the character belongs to other'],
  ])('refuses the draft file %j', (content, message) => {
    expect(() => readCharacterFile(file(JSON.stringify(content)), 'mausritter')).toThrow(message);
  });

  it('renames replaced entries and names the character after the file', () => {
    expect(characterOfFile(file(JSON.stringify(mouse)), 'mausritter', [torch])).toEqual({
      id: 'hero',
      label: 'hero',
      fromVersion: null,
      draft: { ...mouse, entries: [{ id: 'mausritter:item:torch' }] },
    });
  });
});

describe('exampleCharacters', () => {
  it('offers the golden cases of deriveStats that expect no error', () => {
    const characters = examples(temporaryFolder(), [
      goldenCase('A mouse with room left'),
      goldenCase('a broken mouse', { expected: undefined, error: 'broken' }),
      goldenCase('a roll', { operation: 'resolveRoll' }),
    ]);

    expect(characters.map(({ id, label }) => [id, label])).toEqual([
      ['a-mouse-with-room-left', 'A mouse with room left'],
    ]);
    expect(characters[0]!.draft.entries).toEqual([{ id: 'mausritter:item:torch' }]);
  });

  it('gives unique ids that are safe as file names', () => {
    const ids = examples(temporaryFolder(), [
      goldenCase('Mäuse / Ritter?'),
      goldenCase('mause ritter'),
      goldenCase('..'),
      goldenCase('x'.repeat(200)),
    ]).map(({ id }) => id);

    expect(ids).toEqual(['mause-ritter', 'mause-ritter-2', 'character', 'x'.repeat(60)]);
  });

  it('takes the snapshots of the newest release and migrates only an older one', () => {
    const plugin = temporaryFolder();
    writeSnapshot(plugin, '0.9.0', 'first');
    writeSnapshot(plugin, '0.10.0', 'second');
    cpSync(join(plugin, 'migrations/fixtures/0.9.0'), join(plugin, 'migrations/fixtures/draft'), { recursive: true });

    expect(examples(plugin, [], '1.0.0')).toMatchObject([
      { id: 'second-0-10-0', label: 'second (0.10.0)', fromVersion: '0.10.0' },
    ]);
    expect(examples(plugin, [], '0.10.0')).toMatchObject([{ fromVersion: null }]);
  });

  it('leaves out an example that is no character of the system', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(examples(temporaryFolder(), [goldenCase('empty', { input: {} })])).toEqual([]);
    expect(error).toHaveBeenCalledWith('The example "empty" is left out: it is no character of mausritter.');
  });
});
