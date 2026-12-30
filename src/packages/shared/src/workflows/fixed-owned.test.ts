import { describe, expect, it } from 'vitest';

import type { Choice, Entry, PluginPack } from '@lorewyrm/plugin-api';

import { packFind } from '../rule-engine/pack-find';
import { fixedOwned } from './fixed-owned';

const scout: Entry = { id: 'demo:trade:scout', type: 'trade', name: { en: 'Scout' } };
const pack: Pick<PluginPack, 'workflows'> = {
  workflows: [
    {
      id: 'level-up',
      kind: 'advance',
      label: { en: 'Level up' },
      steps: [],
      entryLevels: { choice: 'trade', entries: { types: ['trade'] } },
    },
  ],
};
const find = packFind((id) => (id === scout.id ? scout : null), pack);
const choice: Choice = { id: 'trade', type: 'pick', count: 1, from: { types: ['trade'] } };
const character = { systemId: 'demo', values: {}, choices: {}, entries: [], additions: [{ id: scout.id }] };

function ownedFor(key: string): string[] {
  return fixedOwned(
    { key, choice },
    character,
    find,
    ({ en }) => en,
    () => 'From the game master',
  ).map(({ id }) => id);
}

describe('fixedOwned', () => {
  it('locks what the game master added, but not where the level-up lets it rise', () => {
    expect(ownedFor('demo:folk:hill#trade')).toEqual([scout.id]);
    expect(ownedFor('level-up#trade')).toEqual([]);
  });
});
