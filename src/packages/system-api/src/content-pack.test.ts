import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { schemaErrors } from '../../../../tooling/system-api-schema.ts';
import { contentPackProblems } from '../../../../tooling/validate-content-pack.ts';

const samples = join(import.meta.dirname, '..', 'fixtures', 'content-packs');
const copies: string[] = [];

type Pack = { entries: Record<string, unknown>[] };

function copyOf(name: string, change: (pack: Pack) => void): string {
  const directory = mkdtempSync(join(tmpdir(), 'content-pack-'));
  copies.push(directory);
  cpSync(join(samples, name), directory, { recursive: true });
  const pack = JSON.parse(readFileSync(join(directory, 'pack.json'), 'utf8')) as Pack;
  change(pack);
  writeFileSync(join(directory, 'pack.json'), JSON.stringify(pack));
  return directory;
}

afterEach(() => {
  copies.splice(0).forEach((directory) => rmSync(directory, { recursive: true, force: true }));
});

describe('content packs', () => {
  it.each(['dnd-2024-sample', 'mausritter-sample'])('accepts the sample %s', (name) => {
    expect(contentPackProblems(join(samples, name))).toEqual([]);
  });

  it('rejects an entry without German name unless it is marked as untranslated', () => {
    const missing = copyOf('dnd-2024-sample', (pack) => {
      delete (pack.entries[0]!['name'] as Record<string, string>)['de'];
    });
    const marked = copyOf('dnd-2024-sample', (pack) => {
      delete (pack.entries[0]!['name'] as Record<string, string>)['de'];
      delete (pack.entries[0]!['description'] as Record<string, string>)['de'];
      pack.entries[0]!['untranslated'] = ['de'];
    });

    expect(contentPackProblems(missing)).toEqual(['dnd-2024:spell:ember-dart: the name has no de text']);
    expect(contentPackProblems(marked)).toEqual([]);
  });

  it('rejects undeclared sources, missing images and duplicate ids', () => {
    const directory = copyOf('dnd-2024-sample', (pack) => {
      pack.entries[0]!['sources'] = [{ source: 'unknown-book' }];
      (pack.entries[2]!['image'] as Record<string, string>)['file'] = 'missing.webp';
      pack.entries.push({ ...pack.entries[1]! });
    });

    expect(contentPackProblems(directory)).toEqual([
      'dnd-2024:spell:ember-dart: the source unknown-book is not declared in the manifest',
      'dnd-2024:monster:cave-toad: the image missing.webp is missing',
      'dnd-2024:spell:frost-veil: duplicate id',
    ]);
  });

  it('rejects a source kind outside srd and book', () => {
    const manifest = JSON.parse(readFileSync(join(samples, 'mausritter-sample', 'pack.json'), 'utf8')) as {
      manifest: { sources: { kind: string }[] };
    };
    manifest.manifest.sources[0]!.kind = 'magazine';

    expect(schemaErrors('ContentPack', manifest)).not.toEqual([]);
  });
});

describe('prerequisites', () => {
  it('accepts nested all, any, not, value and has conditions', () => {
    expect(
      schemaErrors('Prerequisite', {
        all: [
          { value: 'str', min: 13 },
          { any: [{ has: 'dnd-2024:feature:spellcasting' }, { not: { value: 'level', min: 5 } }] },
        ],
      }),
    ).toEqual([]);
  });

  it.each([
    ['an unknown key', { ability: 'str', min: 13 }],
    ['an empty all', { all: [] }],
    ['a has without entry id', { has: 'spellcasting' }],
    ['two conditions in one object', { value: 'str', min: 13, has: 'dnd-2024:feat:alert' }],
  ])('rejects %s', (_, prerequisite) => {
    expect(schemaErrors('Prerequisite', prerequisite)).not.toEqual([]);
  });
});
