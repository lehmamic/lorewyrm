import { describe, expect, it } from 'vitest';

import { isInFight } from './line-up';

const vex = { characterId: 'sheet-of-vex', companionArticleId: 'vex' };
const fighter = (side: string, characterId: string | null, npcId: string | null) => ({ side, characterId, npcId });

describe('isInFight', () => {
  it.each([
    ['its own character', [fighter('ALLY', 'sheet-of-vex', null)], true],
    ['the NPC on the side of the group', [fighter('ALLY', null, 'vex')], true],
    ['the NPC as an enemy, who can change the side', [fighter('ENEMY', 'sheet-of-vex', 'vex')], false],
    ['only others', [fighter('ALLY', null, 'bram')], false],
  ])('knows an NPC of the group by %s', (_, fighters, expected) => {
    expect(isInFight(fighters, vex)).toBe(expected);
  });

  it('knows a character of a player by its id', () => {
    const aria = { characterId: 'aria' };

    expect(isInFight([fighter('PARTY', 'aria', null)], aria)).toBe(true);
    expect(isInFight([fighter('ENEMY', null, 'vex')], aria)).toBe(false);
  });
});
