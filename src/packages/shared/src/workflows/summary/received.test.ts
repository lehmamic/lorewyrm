import { expect, it } from 'vitest';

import type { CharacterDraft, Entry, PluginPack } from '@lorewyrm/plugin-api';

import { packFind } from '../../rule-engine/pack-find';
import { received } from './received';

const gear = (id: string, contents?: Entry['contents']): Entry => ({
  id: `demo:gear:${id}`,
  type: 'gear',
  name: { en: id },
  contents,
});
const pack: PluginPack = {
  entries: [
    gear('crate', [{ entry: 'demo:gear:kit', quantity: 2 }]),
    gear('kit', [{ entry: 'demo:gear:rope', quantity: 1 }]),
    gear('sack', [{ entry: 'demo:gear:rope', quantity: 1 }]),
    gear('rope'),
  ],
  sheet: {
    sections: [
      {
        id: 'packs',
        label: { en: 'Packs' },
        layout: 'list',
        fields: [{ id: 'packs', widget: 'inventory', bind: 'inventory', label: { en: 'Carried' } }],
      },
    ],
  },
};
const find = packFind((id: string) => pack.entries.find((entry) => entry.id === id) ?? null, {});
const character: CharacterDraft = {
  systemId: 'demo',
  values: {},
  choices: {},
  entries: [{ id: 'demo:gear:crate' }, { id: 'demo:gear:sack' }],
};

it('names the unpacked pack that an item comes from, not one that is still carried', () => {
  const inventory = {
    rope: { entry: 'demo:gear:rope', quantity: 2 },
    sack: { entry: 'demo:gear:sack', quantity: 1 },
  };
  const [group] = received(
    { character, data: { stats: { values: {}, inventory }, rolls: [], hasFailed: false }, find },
    { pack, workflow: {}, localize: ({ en }) => en, originsOf: () => [] },
  );

  expect(group!.items.map(({ name, origins }) => [name, origins.map(({ from }) => from)])).toEqual([
    ['rope', ['kit']],
    ['sack', []],
  ]);
});
