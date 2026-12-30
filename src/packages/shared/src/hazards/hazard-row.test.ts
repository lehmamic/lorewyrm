import { describe, expect, it } from 'vitest';

import { hazardIndex, newHazardRow } from './hazard-row';

const net = newHazardRow({ id: 'net', name: 'Net' });
const pit = newHazardRow({ id: 'pit', name: 'Pit' });

describe('the place of a hazard in a list that changed', () => {
  it('goes by the id, whatever stands before it', () => {
    const rows = [pit, { ...net, id: 'b' }, { ...net, id: 'a' }];

    expect(hazardIndex(rows, 'net:0', 'a')).toBe(2);
    expect(hazardIndex(rows, 'net:0', 'gone')).toBe(-1);
  });

  it('goes by the place among the rows of its entry while it has no id', () => {
    expect(hazardIndex([net, pit, net], 'net:1', null)).toBe(2);
    expect(hazardIndex([{ ...net, id: 'a' }, pit], 'net:1', null)).toBe(-1);
  });
});
