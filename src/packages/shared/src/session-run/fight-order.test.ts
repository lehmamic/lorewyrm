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
  removeFighters,
  startRounds,
  takeOut,
  turnOrder,
  undoRemove,
  undoTakeOut,
  undoTurn,
  withInitiatives,
  withLiveVitals,
} from './fight-order';

function fighter(id: string, groupKey: string, initiative: number | null, overrides: Partial<Fighter> = {}): Fighter {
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
    side: FighterSide.Enemy,
    groupKey,
    initiative,
    initiativeBonus: 0,
    initiativeDice: null,
    maximumHitPoints: 10,
    damage: 0,
    temporaryHitPoints: 0,
    conditions: [],
    isOut: false,
    hazardId: null,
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
  removedFighterIds: [],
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
    const first = takeOut(fight, 'owl-1');
    const second = takeOut(first, 'owl-2');
    const last = takeOut(second, 'mira');

    expect(first.activeFighterId).toBe('owl-2');
    expect(second.activeFighterId).toBe('mira');
    expect(last.activeFighterId).toBeNull();
    expect(changeFighter(last, 'mira', (one) => ({ ...one, isOut: false })).activeFighterId).toBe('mira');
  });

  it('gives turn and round back when taking out the last group is undone', () => {
    const before = fightOf([...owls, vex], 1, 'vex');
    const after = takeOut(before, 'vex');

    expect(after).toMatchObject({ round: 2, activeFighterId: 'owl-1' });
    expect(undoTakeOut(after, 'vex', before, after)).toEqual(before);
  });

  it('keeps a later turn when taking out is undone', () => {
    const before = fightOf([...owls, mira, vex], 1, 'vex');
    const after = takeOut(before, 'vex');
    const undone = undoTakeOut(nextTurn(after), 'vex', before, after);

    expect(undone).toMatchObject({ round: 2, activeFighterId: 'mira' });
    expect(undone.fighters.some(({ isOut }) => isOut)).toBe(false);
  });

  it('gives somebody the turn when the initiative or the order changes and nobody had it', () => {
    const fight = fightOf([{ ...owls[0]!, isOut: true }, mira, vex], 1);

    expect(withInitiatives(fight, new Map([['vex', 20]]))).toMatchObject({ round: 1, activeFighterId: 'vex' });
    expect(moveGroup(fight, 'vex', -1)).toMatchObject({ round: 1, activeFighterId: 'vex' });
    expect(withInitiatives({ ...fight, round: 0 }, new Map([['vex', 20]])).activeFighterId).toBeNull();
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

  it('steps back one turn, but not after a further one', () => {
    const before = fightOf([...owls, mira], 1, 'mira');
    const after = nextTurn(before);
    expect(after).toMatchObject({ round: 2, activeFighterId: 'owl-1' });

    expect(undoTurn(after, before, after)).toMatchObject({ round: 1, activeFighterId: 'mira' });
    const later = nextTurn(after);
    expect(undoTurn(later, before, after)).toBe(later);
  });

  it('keeps the turn when an older undo comes after the removal of who had it', () => {
    const last = fighter('eel', 'eel', 5);
    const before = fightOf([...owls, mira, last], 1, 'eel');
    const out = takeOut(before, 'eel');
    const passed = nextTurn(before);
    expect(out).toMatchObject({ round: 2, activeFighterId: 'owl-1' });

    const removed = removeFighters(out, ['eel']);
    expect(undoTakeOut(removed, 'eel', before, out)).toBe(removed);

    const removedLater = removeFighters(passed, ['eel']);
    expect(undoTurn(removedLater, before, passed)).toMatchObject({ round: 2, activeFighterId: 'owl-1' });
  });
});

describe('live values of an NPC', () => {
  it('takes the maximum of the stat block when the game master has set none', () => {
    const warden = { ...vex, liveNpcId: 'vex', maximumHitPoints: 30, statblockMaximumHitPoints: 9 };
    const held = { damage: 12, temporaryHitPoints: 0, conditions: [] };
    const shown = (maximumHitPoints: number | null) =>
      withLiveVitals(fightOf([warden]), () => ({ ...held, maximumHitPoints })).fighters[0];

    expect(shown(null)).toMatchObject({ maximumHitPoints: 9, damage: 9 });
    expect(shown(20)).toMatchObject({ maximumHitPoints: 20, damage: 12 });
  });
});

describe('removing fighters', () => {
  const ids = ({ fighters }: Fight) => fighters.map(({ id }) => id);

  it('takes them off, says so and brings them back at the old place', () => {
    const before = fightOf([mira, ...owls, vex]);
    const after = removeFighters(before, ['owl-1', 'owl-2']);

    expect(ids(after)).toEqual(['mira', 'vex']);
    expect(after.removedFighterIds).toEqual(['owl-1', 'owl-2']);
    expect(undoRemove(after, ['owl-1', 'owl-2'], before, after)).toEqual(before);
  });

  it.each([
    ['a mate', 'owl-1', { round: 1, activeFighterId: 'owl-2' }],
    ['the next group after the last of its group', 'vex', { round: 1, activeFighterId: 'mira' }],
    ['the next round after the last of the round', 'rat', { round: 2, activeFighterId: 'owl-1' }],
  ])('passes the turn to %s and gives it back with undo', (_, id, turn) => {
    const rat = fighter('rat', 'rat', 1);
    const before = fightOf([...owls, vex, mira, rat], 1, id);
    const after = removeFighters(before, [id]);

    expect(after).toMatchObject(turn);
    expect(undoRemove(after, [id], before, after)).toEqual(before);
  });

  it('keeps the turn of somebody who stays, and a later turn when it is undone', () => {
    const before = fightOf([...owls, mira, vex], 1, 'vex');
    expect(removeFighters(before, ['mira'])).toMatchObject({ round: 1, activeFighterId: 'vex' });

    const after = removeFighters(before, ['vex']);
    expect(undoRemove(nextTurn(after), ['vex'], before, after)).toMatchObject({ round: 2, activeFighterId: 'mira' });
  });

  it('leaves nobody on turn when the last fighter goes, and gives the turn back', () => {
    const before = fightOf([vex], 3, 'vex');
    const after = removeFighters(before, ['vex']);

    expect(after).toMatchObject({ round: 3, activeFighterId: null, fighters: [] });
    expect(undoRemove(after, ['vex'], before, after)).toEqual(before);
  });

  it('comes back with the initiative its group has by then, next to its mates', () => {
    const before = fightOf([...owls, mira, vex]);
    const after = removeFighters(before, ['owl-1']);
    const changed = withInitiatives({ ...after, fighters: after.fighters.toReversed() }, new Map([['owl', 3]]));
    const undone = undoRemove(changed, ['owl-1'], before, after);

    expect(ids(undone)).toEqual(['vex', 'mira', 'owl-1', 'owl-2']);
    expect(undone.fighters.map(({ initiative }) => initiative)).toEqual([12, 12, 3, 3]);
  });

  it('comes back into a fight that was loaded again, and never twice', () => {
    const before = fightOf([...owls, vex]);
    const after = removeFighters(before, ['owl-2']);
    const loaded = fightOf([owls[0]!, vex]);

    expect(undoRemove(loaded, ['owl-2'], before, after)).toEqual(before);
    expect(undoRemove(before, ['owl-2'], before, after)).toBe(before);
  });
});

describe('a waiting hazard', () => {
  const hazard = (id: string, initiative: number | null, overrides: Partial<Fighter> = {}) =>
    fighter(id, `hazard:${id}`, initiative, { hazardId: id, maximumHitPoints: null, ...overrides });
  const fightOf = (fighters: Fighter[], activeFighterId: string | null, round = 1): Fight => ({
    round,
    activeFighterId,
    fighters,
    removedFighterIds: [],
  });

  it('is in no turn order and never has the turn', () => {
    const fight = fightOf([hazard('net', null), fighter('a', 'a', 12)], null, 0);

    expect(turnOrder(fight.fighters).map(({ key }) => key)).toEqual(['a']);
    expect(startRounds(fight).activeFighterId).toBe('a');
    expect(nextTurn(startRounds(fight))).toMatchObject({ activeFighterId: 'a', round: 2 });
    expect(startRounds(fightOf([hazard('net', null)], null, 0))).toMatchObject({ round: 1, activeFighterId: null });
  });

  it('passes the turn on when the active hazard is taken out of the initiative or removed', () => {
    const fight = fightOf([fighter('a', 'a', 20), hazard('net', 15), fighter('b', 'b', 10)], 'net');

    expect(withInitiatives(fight, new Map([['hazard:net', null]]))).toMatchObject({ activeFighterId: 'b', round: 1 });
    expect(removeFighters(fight, ['net'])).toMatchObject({ activeFighterId: 'b', round: 1 });
    expect(withInitiatives(fightOf([hazard('net', 15)], 'net'), new Map([['hazard:net', null]]))).toMatchObject({
      activeFighterId: null,
    });
  });

  it('takes the turn when it comes into an empty order', () => {
    const fight = fightOf([hazard('net', null)], null);

    expect(withInitiatives(fight, new Map([['hazard:net', 5]])).activeFighterId).toBe('net');
  });

  it('stays in the fight when groups are moved', () => {
    const fight = fightOf([hazard('net', null), fighter('a', 'a', 12), fighter('b', 'b', 12)], 'a');

    expect(moveGroup(fight, 'a', 1).fighters.map(({ id }) => id)).toEqual(['b', 'a', 'net']);
  });
});
