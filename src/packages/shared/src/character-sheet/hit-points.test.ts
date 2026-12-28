import { describe, expect, it } from 'vitest';

import { damaged, grantedTemporary, healed, hitPointsOf, hitPointsPatch, withTemporary } from './hit-points';

const points = { max: 20, used: 4, temporary: 5 };

describe('hit points', () => {
  it('takes damage from the temporary points first and stops at the maximum', () => {
    expect(damaged(points, 3)).toEqual({ max: 20, used: 4, temporary: 2 });
    expect(damaged(points, 8)).toEqual({ max: 20, used: 7, temporary: 0 });
    expect(damaged(points, 100)).toEqual({ max: 20, used: 20, temporary: 0 });
  });

  it('heals down to no damage and gives no temporary points back', () => {
    expect(healed({ ...points, temporary: 0 }, 10)).toEqual({ max: 20, used: 0, temporary: 0 });
    expect(healed(points, 1)).toEqual({ max: 20, used: 3, temporary: 5 });
  });

  it('grants the higher value instead of a sum, and sets one exactly', () => {
    expect(grantedTemporary(points, 3).temporary).toBe(5);
    expect(grantedTemporary(points, 8).temporary).toBe(8);
    expect(withTemporary(points, 3).temporary).toBe(3);
    expect(withTemporary(points, 0).temporary).toBe(0);
  });

  it('reads and writes the points of a sheet', () => {
    const read = hitPointsOf('hp', 10, { used: { hp: 30 }, values: { 'hp.temp': 2 } });

    expect(read).toEqual({ key: 'hp', max: 10, used: 10, temporary: 2 });
    expect(hitPointsPatch({ ...read, used: 0, temporary: 0 })).toEqual({
      used: { hp: null },
      values: { 'hp.temp': null },
    });
  });
});
