import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { Entry } from '../src/packages/plugin-api/src/v1/schema-types.ts';
import { type ArmorRules, serializeEntries, withArmorRules } from './srd-armor-rules.ts';

const system = resolve(import.meta.dirname, '../src/systems/dnd-2024');
const rules = JSON.parse(readFileSync(join(system, 'armor-rules.json'), 'utf8')) as ArmorRules;
const entryFiles = readdirSync(join(system, 'srd')).filter(
  (file) => file.endsWith('.json') && !['names.json', 'untranslated.json'].includes(file),
);
const read = (file: string) => readFileSync(join(system, 'srd', file), 'utf8');

describe('the armor rules of the SRD files', () => {
  it.each(entryFiles)('are what the extraction would write into %s', (file) => {
    const entries = JSON.parse(read(file)) as Entry[];

    expect(serializeEntries(entries.map((entry) => withArmorRules(entry, rules)))).toBe(read(file));
  });

  it('puts the weapon into the damage of its attack', () => {
    const club: Entry = {
      id: 'dnd-2024:weapon:club',
      type: 'weapon',
      name: { en: 'Club' },
      rolls: [{ id: 'attack', type: 'attack', stat: 'str', damage: [{ id: 'damage', type: 'damage', dice: '1d4' }] }],
    };

    expect(withArmorRules(club, {}).rolls).toMatchObject([{ damage: [{ data: { weapon: club.id } }] }]);
  });
});
