import { describe, expect, it } from 'vitest';

import type { RollDescription, SheetAction } from '@lorewyrm/plugin-api';

import { type ActionFilter, filterValue, matchesFilter, offeredFilters, shownActions } from './actions';
import type { SheetContent } from './sheet-content';

const rolls: RollDescription[] = [
  { id: 'hook', type: 'attack', entry: 'x:tool:hook', text: '+4', notes: 'Reach', damage: [{ text: '1d8' }] as never },
  { id: 'pot', type: 'save', entry: 'x:tool:pot', text: 'DC 12' },
  { id: 'pot-damage', type: 'damage', entry: 'x:tool:pot', text: '2d4' },
  { id: 'look', type: 'check', text: '+1' },
  { id: 'ash', type: 'damage', text: '1d4' },
  { id: 'dex', type: 'save', text: 'DC 13' },
  { id: 'con', type: 'save', text: 'DC 14' },
];
const english = (text: { en?: string }) => text.en!;

function contentOf(actions: SheetAction[], used: Record<string, number> = {}): SheetContent {
  return {
    character: { systemId: 'x', values: {}, choices: {}, entries: [], play: { used } },
    data: {
      stats: {
        values: {},
        resources: { breath: { max: 3, recharge: 'rest' }, none: { max: 0 } },
        actions,
      },
      rolls,
      hasFailed: false,
    },
    find: () => null,
  };
}

const action = (id: string, rest: Partial<SheetAction> = {}): SheetAction => ({ id, label: { en: id }, ...rest });
const groups = [
  { id: 'attack', label: { en: 'Grouped like the filter' } },
  { id: 'reaction', label: { en: 'Reaction' } },
  { id: 'empty', label: { en: 'Empty' } },
];

describe('Shown actions', () => {
  it('takes rolls, damage and notes from the referenced rolls', () => {
    const [hook, pot] = shownActions(
      contentOf([action('hook', { rolls: ['hook'] }), action('pot', { rolls: ['pot'], properties: { en: 'Thrown' } })]),
      english,
    );

    expect(hook).toMatchObject({
      properties: 'Reach',
      checks: [{ roll: { id: 'hook' }, damage: [{ text: '1d8' }] }],
    });
    expect(pot).toMatchObject({ properties: 'Thrown', checks: [{ damage: [{ id: 'pot-damage' }] }] });
  });

  it('gives named damage to the only check, or keeps it apart when several checks could own it', () => {
    const [single, several] = shownActions(
      contentOf([
        action('single', { rolls: ['pot-damage', 'look'] }),
        action('several', { rolls: ['look', 'pot', 'pot-damage', 'ash'] }),
      ]),
      english,
    );

    expect(single).toMatchObject({ checks: [{ roll: { id: 'look' }, damage: [{ id: 'pot-damage' }] }], damage: [] });
    expect(several).toMatchObject({
      checks: [
        { roll: { id: 'look' }, damage: [] },
        { roll: { id: 'pot' }, damage: [{ id: 'pot-damage' }] },
      ],
      damage: [{ id: 'ash' }],
    });
  });

  it('ignores unknown rolls, resources and groups and resources without a maximum', () => {
    const shown = shownActions(
      contentOf([
        action('song', { rolls: ['nothing'], resource: 'gone', group: 'song' }),
        action('dry', { resource: 'none' }),
      ]),
      english,
      groups,
    );

    expect(shown.map(({ checks, damage, resource, group }) => ({ checks, damage, resource, group }))).toEqual([
      { checks: [], damage: [], resource: null, group: null },
      { checks: [], damage: [], resource: null, group: null },
    ]);
  });

  it('keeps the used uses within the maximum', () => {
    const [whistle] = shownActions(contentOf([action('whistle', { resource: 'breath' })], { breath: 9 }), english);

    expect(whistle!.resource).toEqual({ key: 'breath', max: 3, used: 3, recharge: 'rest' });
  });

  it('counts saves as an attack when the action has damage that belongs to no check', () => {
    const [burst, calm] = shownActions(
      contentOf([action('burst', { rolls: ['dex', 'con', 'ash'] }), action('calm', { rolls: ['dex', 'con'] })]),
      english,
    );

    expect(matchesFilter(burst!, { kind: 'attack' })).toBe(true);
    expect(matchesFilter(calm!, { kind: 'attack' })).toBe(false);
  });

  it('offers only filters with an entry, in their order, and an action under every one that fits', () => {
    const shown = shownActions(
      contentOf([
        action('pot', { rolls: ['pot'], group: 'attack', resource: 'breath' }),
        action('look', { rolls: ['look'], group: 'reaction' }),
        action('song'),
      ]),
      english,
      groups,
    );
    const matching = (filter: ActionFilter) => shown.filter((each) => matchesFilter(each, filter)).map(({ id }) => id);

    expect(offeredFilters(shown, groups).map(filterValue)).toEqual([
      'all',
      'attack',
      'group-attack',
      'group-reaction',
      'other',
      'limited',
    ]);
    expect(matching({ kind: 'attack' })).toEqual(['pot']);
    expect(matching({ kind: 'group', id: 'attack' })).toEqual(['pot']);
    expect(matching({ kind: 'other' })).toEqual(['song']);
    expect(matching({ kind: 'limited' })).toEqual(['pot']);
  });
});
