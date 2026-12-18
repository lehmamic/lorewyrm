import { describe, expect, it } from 'vitest';

import {
  canMoveGroup,
  changeFighter,
  type Fight,
  type Fighter,
  FighterSide,
  isDown,
  moveGroup,
  nextTurn,
  startRounds,
  turnOrder,
  withInitiatives,
} from './fight-order';

function fighter(id: string, groupKey: string, initiative: number | null, overrides: Partial<Fighter> = {}): Fighter {
  return {
    id,
    combatantId: `combatant-${groupKey}`,
    characterId: null,
    name: groupKey,
    number: 1,
    side: FighterSide.Enemy,
    groupKey,
    initiative,
    initiativeBonus: 0,
    maximumHitPoints: 10,
    damage: 0,
    conditions: [],
    isOut: false,
    ...overrides,
  };
}

const mira = fighter('mira', 'mira', 12, {
  characterId: 'character-1',
  combatantId: null,
  side: FighterSide.Party,
  maximumHitPoints: null,
});
const owls = [fighter('owl-1', 'owl', 15), fighter('owl-2', 'owl', 15)];
const vex = fighter('vex', 'vex', 12);
const fightOf = (fighters: Fighter[], round = 0, activeFighterId: string | null = null): Fight => ({
  round,
  activeFighterId,
  fighters,
});
const keys = ({ fighters }: Fight) => turnOrder(fighters).map(({ key }) => key);

describe('fight order', () => {
  it('sorts groups by initiative, lets the list decide ties and puts open ones last', () => {
    const open = fighter('rat', 'rat', null);

    expect(keys(fightOf([open, mira, vex, ...owls]))).toEqual(['owl', 'mira', 'vex', 'rat']);
  });

  it('gives a group one turn and counts the rounds', () => {
    const started = startRounds(fightOf([mira, ...owls, vex]));
    const second = nextTurn(started);
    const third = nextTurn(second);

    expect(started).toMatchObject({ round: 1, activeFighterId: 'owl-1' });
    expect(second).toMatchObject({ round: 1, activeFighterId: 'mira' });
    expect(third).toMatchObject({ round: 1, activeFighterId: 'vex' });
    expect(nextTurn(third)).toMatchObject({ round: 2, activeFighterId: 'owl-1' });
  });

  it('skips groups that are out or down, but not a character', () => {
    const down = { damage: 10 };
    const fight = fightOf([{ ...owls[0]!, ...down }, { ...owls[1]!, isOut: true }, mira, vex], 1, 'vex');

    expect(isDown(fight.fighters[0]!)).toBe(true);
    expect(isDown({ ...mira, damage: 10 })).toBe(false);
    expect(nextTurn(fight)).toMatchObject({ round: 2, activeFighterId: 'mira' });
  });

  it('keeps the turn with the only group that can act', () => {
    expect(nextTurn(fightOf([vex], 1, 'vex'))).toMatchObject({ round: 2, activeFighterId: 'vex' });
  });

  it('passes the turn on when the active fighter is taken out', () => {
    const fight = fightOf([...owls, mira], 1, 'owl-1');
    const takeOut = (current: Fight, id: string) => changeFighter(current, id, (one) => ({ ...one, isOut: true }));
    const first = takeOut(fight, 'owl-1');
    const second = takeOut(first, 'owl-2');
    const last = takeOut(second, 'mira');

    expect(first.activeFighterId).toBe('owl-2');
    expect(second.activeFighterId).toBe('mira');
    expect(last.activeFighterId).toBeNull();
    expect(changeFighter(last, 'mira', (one) => ({ ...one, isOut: false })).activeFighterId).toBe('mira');
  });

  it('starts with somebody who is down when nobody else is left', () => {
    expect(startRounds(fightOf([{ ...vex, damage: 10 }]))).toMatchObject({ round: 1, activeFighterId: 'vex' });
    expect(startRounds(fightOf([{ ...vex, isOut: true }]))).toMatchObject({ round: 1, activeFighterId: null });
  });

  it('gives a whole group the same initiative', () => {
    const { fighters } = withInitiatives(fightOf([...owls, vex]), new Map([['owl', 3]]));

    expect(fighters.map(({ initiative }) => initiative)).toEqual([3, 3, 12]);
  });

  it('moves a group only within a tie', () => {
    const fight = fightOf([...owls, mira, vex]);
    const groups = turnOrder(fight.fighters);

    expect(canMoveGroup(groups, 'mira', -1)).toBe(false);
    expect(canMoveGroup(groups, 'vex', 1)).toBe(false);
    expect(moveGroup(fight, 'mira', -1)).toBe(fight);
    expect(keys(moveGroup(fight, 'vex', -1))).toEqual(['owl', 'vex', 'mira']);
    expect(keys(moveGroup(fight, 'mira', 1))).toEqual(['owl', 'vex', 'mira']);
  });
});
