import { describe, expect, it, vi } from 'vitest';

import type { Fighter } from './fight-order';
import { rollInitiative } from './roll-initiative';

function fighter(id: string, groupKey: string, overrides: Partial<Fighter> = {}): Fighter {
  return {
    id,
    combatantId: `combatant-${groupKey}`,
    characterId: null,
    name: groupKey,
    number: 1,
    side: 'ENEMY',
    groupKey,
    initiative: null,
    initiativeBonus: 2,
    maximumHitPoints: null,
    damage: 0,
    conditions: [],
    isOut: false,
    ...overrides,
  };
}

const owls = [fighter('owl-1', 'owl'), fighter('owl-2', 'owl')];
const npc = fighter('vex', 'vex', { characterId: 'character-9', initiativeBonus: null });
const mira = fighter('mira', 'mira', { characterId: 'character-1', combatantId: null, side: 'PARTY' });

describe('rollInitiative', () => {
  it('rolls once for equal monsters and alone for an NPC, not for characters', () => {
    const roll = vi.fn().mockReturnValueOnce(10).mockReturnValueOnce(7);

    expect([...rollInitiative([...owls, npc, mira], { dice: '1d20', withCharacters: false }, roll)]).toEqual([
      ['owl', 12],
      ['vex', 7],
    ]);
    expect(roll).toHaveBeenCalledTimes(2);
  });

  it('rolls for characters when asked', () => {
    expect([...rollInitiative([mira], { dice: '1d20', withCharacters: true }, () => 4)]).toEqual([['mira', 6]]);
  });

  it('keeps values that are there, and rolls again when none is open', () => {
    const typed = { ...npc, initiative: 15 };

    expect([...rollInitiative([...owls, typed], { dice: '1d20', withCharacters: false }, () => 1)]).toEqual([
      ['owl', 3],
    ]);
    expect([...rollInitiative([typed], { dice: '1d20', withCharacters: false }, () => 1)]).toEqual([['vex', 1]]);
  });
});
