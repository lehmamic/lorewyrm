import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { rarityOf } from './rarity.ts';
import type { PluginPack, SystemData } from './v1/schema-types.ts';

type RarityCase = {
  name: string;
  pack: Pick<PluginPack, 'rarity'>;
  data: SystemData | null;
  expected: { level: number; name: string } | null;
};

const cases = JSON.parse(
  readFileSync(new URL('../fixtures/rarity-cases.json', import.meta.url), 'utf8'),
) as RarityCase[];

describe('rarityOf', () => {
  it.each(cases.map((rarityCase) => [rarityCase.name, rarityCase] as const))('reads %s', (_, rarityCase) => {
    const rarity = rarityOf(rarityCase.pack, { data: rarityCase.data ?? undefined });

    expect(rarity && { level: rarity.level, name: rarity.name.en }).toEqual(rarityCase.expected);
  });
});
