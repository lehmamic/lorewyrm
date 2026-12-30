import { describe, expect, it, vi } from 'vitest';

import type { Fighter } from './fight-order';
import { rollInitiative } from './roll-initiative';

function fighter(id: string, groupKey: string, overrides: Partial<Fighter> = {}): Fighter {
  return {
    id,
    combatantId: `combatant-${groupKey}`,
    characterId: null,
    entryId: null,
    statblockId: null,
    npcId: null,
    avatarImageId: null,
    name: groupKey,
    number: 1,
    side: 'ENEMY',
    groupKey,
    initiative: null,
    initiativeBonus: 2,
    initiativeDice: null,
    maximumHitPoints: null,
    damage: 0,
    temporaryHitPoints: 0,
    conditions: [],
    isOut: false,
    hazardId: null,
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

  it('rolls the dice of a character instead of dice plus bonus', () => {
    const hampered = fighter('mira', 'mira', {
      characterId: 'character-1',
      combatantId: null,
      side: 'PARTY',
      initiativeBonus: 3,
      initiativeDice: '2d20kl1+3',
    });
    const roll = vi.fn().mockReturnValueOnce(15).mockReturnValueOnce(4);

    expect([...rollInitiative([hampered], { dice: '1d20', withCharacters: true }, roll)]).toEqual([['mira', 7]]);
    expect(roll).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['2d20kh1-1', 14],
    ['2d20kl1', 4],
  ])('reads %s', (initiativeDice, total) => {
    const roll = vi.fn().mockReturnValueOnce(15).mockReturnValueOnce(4);
    const own = fighter('vex', 'vex', { initiativeDice });

    expect([...rollInitiative([own], { dice: '1d20', withCharacters: false }, roll)]).toEqual([['vex', total]]);
  });

  it('falls back to dice plus bonus for an expression it cannot read', () => {
    const own = fighter('vex', 'vex', { initiativeDice: '1d20 with disadvantage' });

    expect([...rollInitiative([own], { dice: '1d20', withCharacters: false }, () => 5)]).toEqual([['vex', 7]]);
  });
});

describe('rollInitiative with hazards', () => {
  it('rolls for no hazard, neither a waiting one nor one with a fixed value', () => {
    const fighters = [
      fighter('goblin-1', 'goblin'),
      fighter('net-1', 'hazard:net', { hazardId: 'net' }),
      fighter('gale-1', 'hazard:gale', { hazardId: 'gale', initiative: 20 }),
    ];

    const rolled = () => rollInitiative(fighters, { dice: '1d20', withCharacters: true }, () => 4);

    expect([...rolled().keys()]).toEqual(['goblin']);
    fighters[0] = fighter('goblin-1', 'goblin', { initiative: 6 });
    // Rolling again leaves them alone too
    expect([...rolled().keys()]).toEqual(['goblin']);
  });
});
