import { describe, expect, it } from 'vitest';

import { canJoinFight, isInFight } from './line-up';

const vex = { characterId: 'sheet-of-vex', companionArticleId: 'vex' };
const aria = { characterId: 'aria' };
const fighter = (side: string, characterId: string | null, npcId: string | null) => ({ side, characterId, npcId });

describe('Who is in a fight and who can still join it', () => {
  it.each([
    ['an NPC of the group with its sheet', vex, fighter('ALLY', 'sheet-of-vex', null), true, false],
    ['an NPC of the group that is still an enemy', vex, fighter('ENEMY', 'sheet-of-vex', 'vex'), true, true],
    ['an NPC of the group without its sheet', vex, fighter('ALLY', null, 'vex'), true, true],
    ['an NPC of the group beside others', vex, fighter('ALLY', null, 'bram'), false, true],
    ['a character of a player', aria, fighter('PARTY', 'aria', null), true, false],
    ['a character of a player beside others', aria, fighter('ENEMY', null, 'vex'), false, true],
  ])('knows %s', (_, character, found, isIn, canJoin) => {
    expect(isInFight([found], character)).toBe(isIn);
    expect(canJoinFight([found], character)).toBe(canJoin);
  });
});
