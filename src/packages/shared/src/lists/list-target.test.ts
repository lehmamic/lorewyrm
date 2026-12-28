import { describe, expect, it } from 'vitest';

import { Locale } from '../i18n/locale';
import { groupByTarget, knownFilter, type ListTarget, matchesFilter, noTarget, targetsOf } from './list-target';

type Item = { name: string; targets: readonly ListTarget[] };

const session = (number: number): ListTarget => ({ id: `s${number}`, name: `Session ${number}` });
const items: Item[] = [
  { name: 'loose', targets: [] },
  { name: 'late', targets: [session(10)] },
  { name: 'early', targets: [session(2)] },
  { name: 'also late', targets: [session(10)] },
];
const targetsOfItem = ({ targets }: Item) => targets;

describe('list targets', () => {
  it('groups by target in the order of the names, without a target last', () => {
    const groups = groupByTarget(items, targetsOfItem, Locale.English);

    expect(groups.map(({ target, items: grouped }) => [target?.name ?? null, grouped.map(({ name }) => name)])).toEqual(
      [
        ['Session 2', ['early']],
        ['Session 10', ['late', 'also late']],
        [null, ['loose']],
      ],
    );
  });

  it('keeps targets with the same name apart', () => {
    const twins = ['a', 'b'].map((id) => ({ name: id, targets: [{ id, name: 'The gate' }] }));

    expect(groupByTarget(twins, targetsOfItem, Locale.English)).toHaveLength(2);
  });

  it('lists every target once', () => {
    expect(targetsOf(items, targetsOfItem, Locale.English)).toEqual([session(2), session(10)]);
  });

  it('filters by a target or by none and ignores an unknown one', () => {
    const targets = targetsOf(items, targetsOfItem, Locale.English);
    const namesFor = (filter: string | null) =>
      items.filter((item) => matchesFilter(item.targets, knownFilter(filter, targets))).map(({ name }) => name);

    expect(namesFor('s2')).toEqual(['early']);
    expect(namesFor(noTarget)).toEqual(['loose']);
    expect(namesFor('gone')).toHaveLength(4);
    expect(namesFor(null)).toHaveLength(4);
  });

  it('lists an item with several targets under each and matches any of them', () => {
    const both: Item = { name: 'both', targets: [session(2), session(10)] };
    const all = [...items, both];
    const groups = groupByTarget(all, targetsOfItem, Locale.English);
    const namesFor = (filter: string) =>
      all.filter((item) => matchesFilter(item.targets, filter)).map(({ name }) => name);

    expect(groups.map(({ target, items: grouped }) => [target?.name ?? null, grouped.map(({ name }) => name)])).toEqual(
      [
        ['Session 2', ['early', 'both']],
        ['Session 10', ['late', 'also late', 'both']],
        [null, ['loose']],
      ],
    );
    expect(namesFor('s2')).toEqual(['early', 'both']);
    expect(namesFor('s10')).toEqual(['late', 'also late', 'both']);
    expect(namesFor(noTarget)).toEqual(['loose']);
  });
});
