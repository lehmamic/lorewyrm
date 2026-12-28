import { describe, expect, it } from 'vitest';

import { ownedSource, purchasedRole } from '@lorewyrm/plugin-api';

import { groupedEntries, originsOf, otherGroupId, resourceKeysOf } from './feature-groups';

const groups = [
  { id: 'post', label: { en: 'Post' } },
  { id: 'honours', label: { en: 'Honours' } },
  { id: 'craft', label: { en: 'Craft' } },
];
const entries = [
  { id: 'x:feature:a', group: 'craft' },
  { id: 'x:feature:b', group: 'post' },
  { id: 'x:feature:c', group: 'unknown' },
];

describe('The groups of features', () => {
  it('follows the order of the plugin, leaves out empty ones and puts the rest last', () => {
    const found = groupedEntries(['x:feature:a', 'x:feature:b', 'x:feature:c', 'x:feature:d'], { groups, entries });

    expect(found?.map(({ id, entryIds }) => [id, entryIds])).toEqual([
      ['post', ['x:feature:b']],
      ['craft', ['x:feature:a']],
      [otherGroupId, ['x:feature:c', 'x:feature:d']],
    ]);
  });

  it('groups nothing when no entry has a known group', () => {
    expect(groupedEntries(['x:feature:c'], { groups, entries })).toBeNull();
    expect(groupedEntries(['x:feature:a'], { entries })).toBeNull();
  });
});

describe('The uses of a feature', () => {
  it('takes each resource of the actions of the entry once', () => {
    const action = (id: string, entry: string, resource?: string) => ({ id, label: { en: id }, entry, resource });

    expect(
      resourceKeysOf('x:feature:a', [
        action('one', 'x:feature:a', 'breath'),
        action('two', 'x:feature:a', 'breath'),
        action('three', 'x:feature:b', 'oil'),
        action('four', 'x:feature:a'),
      ]),
    ).toEqual(['breath']);
  });

  it('finds the action of an entry that was replaced', () => {
    const action = { id: 'one', label: { en: 'One' }, entry: 'x:feature:old', resource: 'breath' };
    const find = (id: string) =>
      id === 'x:feature:old' ? { id: 'x:feature:a', type: 'feature', name: { en: 'A' } } : null;

    expect(resourceKeysOf('x:feature:a', [action], find)).toEqual(['breath']);
  });
});

describe('The origin of a feature', () => {
  const from = (source: string, step?: { track: string; at: number }) =>
    originsOf({ id: 'x:feature:a', sources: [{ from: source, root: source, step }] });

  it('names the entry and the step', () => {
    expect(from('x:calling:one', { track: 'level', at: 2 })).toEqual([
      { kind: 'entry', entryId: 'x:calling:one', step: { track: 'level', at: 2 } },
    ]);
    expect(from('x:calling:one#trade')).toMatchObject([{ entryId: 'x:calling:one' }]);
  });

  it('knows additions and what the character owns itself', () => {
    expect(from('added')).toEqual([{ kind: 'added' }]);
    expect(from('owned')).toEqual([{ kind: 'own' }]);
    expect(from('create#word')).toEqual([{ kind: 'own' }]);
  });
});

describe('The origins of an entry', () => {
  const from = (id: string, role?: string) => ({ from: id, root: id, role });
  const entry = (entryId: string) => ({ kind: 'entry', entryId, step: null });
  const originsFrom = (sources: ReturnType<typeof from>[], field = {}) =>
    originsOf({ id: 'x:tool:picks', sources }, field);

  it('names every entry once, in the order they give it', () => {
    expect(originsFrom([from('x:class:a'), from('x:feat:b#skills'), from('x:class:a#more')])).toEqual([
      entry('x:class:a'),
      entry('x:feat:b'),
    ]);
  });

  it('names what was bought as bought, beside whoever else gave it', () => {
    const purchase = { from: ownedSource, root: 'x:tool:picks', role: purchasedRole, step: undefined };

    expect(originsFrom([purchase])).toEqual([{ kind: 'bought' }]);
    expect(originsFrom([from('x:class:b'), purchase])).toEqual([entry('x:class:b'), { kind: 'bought' }]);
  });

  it('counts only the sources whose role the field shows', () => {
    const sources = [from('x:background:a'), from('x:class:b', 'proficiency'), from('x:class:c', 'prepared')];

    expect(originsFrom(sources, { roles: ['proficiency'] })).toEqual([entry('x:class:b')]);
    expect(originsFrom(sources, { exceptRoles: ['prepared'] })).toEqual([entry('x:background:a'), entry('x:class:b')]);
  });

  it('counts every source when none has a role the field shows', () => {
    expect(originsFrom([from('x:background:a')], { roles: ['proficiency'] })).toEqual([entry('x:background:a')]);
  });

  it('says own only when nothing else gives the entry', () => {
    expect(originsFrom([from('owned'), from('create#languages')])).toEqual([{ kind: 'own' }]);
    expect(originsFrom([from('owned'), from('x:feat:b#pick')])).toEqual([entry('x:feat:b')]);
    expect(originsFrom([from('owned'), from('added')])).toEqual([{ kind: 'added' }]);
  });

  it('names the feature of a choice without an entry of its own', () => {
    const traced = { id: 'x:tongue:a', sources: [from('create#languages')] };

    expect(originsOf(traced, {}, () => 'x:feature:speech')).toEqual([entry('x:feature:speech')]);
    expect(originsOf(traced)).toEqual([{ kind: 'own' }]);
  });
});
