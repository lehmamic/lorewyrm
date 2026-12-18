import { describe, expect, it } from 'vitest';

import { npcPath, toCompendiumId, toSourceNpc } from '../../../../../tooling/import/npc-source.ts';

describe('toCompendiumId', () => {
  it.each([
    ['monster:GoblinBoss', 'dnd-2024:monster:goblin-boss'],
    ['monster:Knight', 'dnd-2024:monster:knight'],
    ['magic-item:BagOfHolding', 'dnd-2024:magic-item:bag-of-holding'],
    ['monster:mr-ratte', 'dnd-2024:monster:mr-ratte'],
    ['2W6 gold', null],
    ['note: burnt', null],
    ['item:potion_of_healing', null],
    ['notiz:schlüssel', null],
    ['item:a--b', null],
    ['item-:ring', null],
    [`item:${'a'.repeat(200)}`, null],
  ])('maps %s', (value, expected) => {
    expect(toCompendiumId('dnd-2024', value)).toBe(expected);
  });

  it('needs a rule system', () => {
    expect(toCompendiumId(null, 'monster:Knight')).toBeNull();
  });
});

describe('toSourceNpc', () => {
  it.each([
    ['only the name of the monster', 'Goblin Boss', null],
    ['more than the name', 'Goblin Boss. Limps', '**Statblock:** Goblin Boss. Limps'],
  ])('keeps the stat block text with %s', (_case, statblockText, secret) => {
    expect(toSourceNpc({ id: 'npc:a', statblock: 'monster:GoblinBoss', statblockText }).texts.secret).toBe(secret);
  });

  it.each([
    [['2W6 GM', ' '], ['2W6 GM']],
    ['a ring, , a key', ['a ring', 'a key']],
    ['Kiste (Seil, Fackeln), 1,5 kg Silber', ['Kiste (Seil, Fackeln)', '1,5 kg Silber']],
    ['1,500 gp,a key', ['1,500 gp', 'a key']],
    ['a box [rope (old, wet), oil], 2W6 GM', ['a box [rope (old, wet), oil]', '2W6 GM']],
    [undefined, []],
  ])('reads the loot %j', (loot, expected) => {
    expect(toSourceNpc({ id: 'npc:a', loot }).loot).toEqual(expected);
  });

  it('reads the keys of linked articles', () => {
    expect(
      toSourceNpc({ id: 'npc:a', groupRef: 'world:order/index', locationRef: 'doc:cellar', location: '' }),
    ).toMatchObject({
      group: { key: 'world/order/index', name: null },
      location: { key: 'doc:cellar', name: null },
    });
  });
});

it('resolves links from the folder of the phase', () => {
  expect(npcPath({ id: 'npc:a', phase: 'phase:arc-01/phase-02' })).toBe('campaigns/arc-01/phase-02/npcs.md');
  expect(npcPath({ id: 'npc:a' })).toBe('campaigns/npcs.md');
});
