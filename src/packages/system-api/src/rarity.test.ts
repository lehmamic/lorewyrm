import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { schemaErrors } from '../../../../tooling/system-api-schema.ts';
import { rarityOf } from './rarity';
import type { PluginPack, SystemData } from './v1/schema-types';

type RarityCase = {
  name: string;
  pack: Pick<PluginPack, 'rarity'>;
  data: SystemData | null;
  expected: { level: number; name: string } | null;
};

const cases = JSON.parse(
  readFileSync(new URL('../fixtures/rarity-cases.json', import.meta.url), 'utf8'),
) as RarityCase[];

function packWith(values: unknown) {
  return { entries: [], rarity: { key: 'grade', values } };
}

describe('rarityOf', () => {
  it.each(cases.map((rarityCase) => [rarityCase.name, rarityCase] as const))('reads %s', (_, rarityCase) => {
    const rarity = rarityOf(rarityCase.pack, { data: rarityCase.data ?? undefined });

    expect(rarity && { level: rarity.level, name: rarity.name.en }).toEqual(rarityCase.expected);
  });
});

describe('the rarity of a pack', () => {
  it.each([1, 6])('accepts level %i', (level) => {
    expect(schemaErrors('PluginPack', packWith({ fine: { level, name: { en: 'Fine' } } }))).toEqual([]);
  });

  it.each([0, 7, 1.5])('rejects level %d', (level) => {
    expect(schemaErrors('PluginPack', packWith({ fine: { level, name: { en: 'Fine' } } }))).not.toEqual([]);
  });

  it('rejects a scale without values', () => {
    expect(schemaErrors('PluginPack', packWith({}))).not.toEqual([]);
  });
});
