import { describe, expect, it } from 'vitest';

import { Locale } from '../i18n/locale';
import { groupByTarget, knownFilter, type ListTarget, matchesFilter, noTarget, targetsOf } from './list-target';

type Item = { name: string; target: ListTarget | null };

const session = (number: number): ListTarget => ({ id: `s${number}`, name: `Session ${number}` });
const items: Item[] = [
  { name: 'loose', target: null },
  { name: 'late', target: session(10) },
  { name: 'early', target: session(2) },
  { name: 'also late', target: session(10) },
];
const targetOf = ({ target }: Item) => target;

describe('list targets', () => {
  it('groups by target in the order of the names, without a target last', () => {
    const groups = groupByTarget(items, targetOf, Locale.English);

    expect(groups.map(({ target, items: grouped }) => [target?.name ?? null, grouped.map(({ name }) => name)])).toEqual(
      [
        ['Session 2', ['early']],
        ['Session 10', ['late', 'also late']],
        [null, ['loose']],
      ],
    );
  });

  it('keeps targets with the same name apart', () => {
    const twins = ['a', 'b'].map((id) => ({ name: id, target: { id, name: 'The gate' } }));

    expect(groupByTarget(twins, targetOf, Locale.English)).toHaveLength(2);
  });

  it('lists every target once', () => {
    expect(targetsOf(items, targetOf, Locale.English)).toEqual([session(2), session(10)]);
  });

  it('filters by a target or by none and ignores an unknown one', () => {
    const targets = targetsOf(items, targetOf, Locale.English);
    const namesFor = (filter: string | null) =>
      items.filter(({ target }) => matchesFilter(target, knownFilter(filter, targets))).map(({ name }) => name);

    expect(namesFor('s2')).toEqual(['early']);
    expect(namesFor(noTarget)).toEqual(['loose']);
    expect(namesFor('gone')).toHaveLength(4);
    expect(namesFor(null)).toHaveLength(4);
  });
});
