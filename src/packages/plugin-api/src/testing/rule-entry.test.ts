import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import schema from '../../schema/v1/system-api.schema.json' with { type: 'json' };
import type { Entry } from '../v1/schema-types.ts';
import { verifyPluginContract } from './contract.ts';
import { createFakeHost } from './fake-host.ts';
import { scriptBundle } from './fixtures.ts';
import { verifyPluginMigrations } from './migrations.ts';

type RuleEntryCase = { name: string; entry: Entry; expected: unknown };

const cases = JSON.parse(
  readFileSync(new URL('../../fixtures/rule-entry-cases.json', import.meta.url), 'utf8'),
) as RuleEntryCase[];

const reader = scriptBundle(
  'reader',
  `definePlugin({
    deriveStats(character, host) { return { values: {}, found: host.entries.get(character.entries[0].id) }; },
    resolveRoll() { return { dice: [] }; },
    migrate(character, context, host) { host.entries.get(character.entries[0].id).description.en; return character; },
  });`,
);

const characterWith = (id: string) => ({ systemId: 'reader', values: {}, choices: {}, entries: [{ id }] });

function read(host: ReturnType<typeof createFakeHost>, id: string): unknown {
  host.load(reader);
  return (host.call('reader', 'deriveStats', characterWith(id)) as { found: unknown }).found;
}

const described: Entry = {
  id: 'reader:item:lamp',
  type: 'item',
  name: { en: 'Lamp' },
  description: { en: 'Glows.' },
  sources: [{ source: 'open-rules' }],
};

const golden = (operation: 'deriveStats' | 'resolveRoll') => ({
  name: operation,
  operation,
  seed: 0,
  input: characterWith(described.id),
  expected:
    operation === 'deriveStats'
      ? {
          values: {},
          found: { id: described.id, type: 'item', name: described.name, description: described.description },
        }
      : { dice: [] },
});

describe('entries of compendium packs on the fake host', () => {
  it.each(cases.map((item) => [item.name, item] as const))('gives a plugin the shared case: %s', (_, item) => {
    expect(read(createFakeHost({ compendium: [item.entry] }), item.entry.id)).toStrictEqual(item.expected);
  });

  it('has a shared case for every property of an entry', () => {
    const covered = new Set(cases.flatMap((item) => Object.keys(item.entry)));

    expect(
      Object.keys(schema.$defs.Entry.properties).filter((property) => !covered.has(property)),
      'Add the property to a case in fixtures/rule-entry-cases.json and decide in its expected whether plugins get it',
    ).toEqual([]);
  });

  it('looks in the compendium, then in the plugin pack, then in the other entries', () => {
    const named = (slug: string, name: string): Entry => ({
      id: `reader:item:${slug}`,
      type: 'item',
      name: { en: name },
    });
    const host = createFakeHost({
      compendium: [named('a', 'compendium')],
      entries: [named('a', 'other'), named('b', 'other'), named('c', 'other')],
    });
    host.load({ ...reader, pack: { entries: [named('a', 'pack'), named('b', 'pack')] } });
    const nameOf = (slug: string) =>
      (host.call('reader', 'deriveStats', characterWith(`reader:item:${slug}`)) as { found: Entry }).found.name.en;

    expect(['a', 'b', 'c'].map(nameOf)).toEqual(['compendium', 'pack', 'other']);
  });

  it('holds golden cases that need a description', () => {
    const cases = [golden('deriveStats'), golden('resolveRoll')];

    expect(verifyPluginContract(reader, cases, { compendium: [described] })).toEqual([]);
  });

  it('migrates characters that need a description', () => {
    const snapshot = { version: '0.0.0', name: 'lamp', character: characterWith(described.id) };
    const bundle = { ...reader, manifest: { ...reader.manifest, version: '1.0.0' } };

    expect(verifyPluginMigrations(bundle, [snapshot], { compendium: [described] }).failures).toEqual([]);
  });
});
