import { describe, expect, it } from 'vitest';

import type { RollDescription, SheetAction } from '@lorewyrm/plugin-api';

import { packFind } from '../rule-engine/pack-find';
import {
  type ActionFilter,
  damageText,
  filterValue,
  matchesFilter,
  offeredFilters,
  placeOf,
  shownActions,
  starredMarks,
} from './actions';
import { type SheetContent, usedEntries } from './sheet-content';

const rolls: RollDescription[] = [
  { id: 'hook', type: 'attack', entry: 'x:tool:hook', text: '+4', notes: 'Reach', damage: [{ text: '1d8' }] as never },
  { id: 'pot', type: 'save', entry: 'x:tool:pot', text: 'DC 12' },
  { id: 'pot-damage', type: 'damage', entry: 'x:tool:pot', text: '2d4' },
  { id: 'look', type: 'check', text: '+1' },
  { id: 'ash', type: 'damage', text: '1d4' },
  { id: 'dex', type: 'save', text: 'DC 13' },
  { id: 'con', type: 'save', text: 'DC 14' },
  { id: 'maul', type: 'attack', text: '+5', damage: [{ id: 'maul-hit', type: 'damage', text: '1d8+3' }] },
  { id: 'two-hands', type: 'damage', text: '1d10+3', label: 'Two hands', alternative: true },
  { id: 'grip', type: 'damage', text: '1d12+3', label: 'Firm grip' },
  {
    id: 'axe',
    type: 'attack',
    text: '+5',
    damage: [
      { id: 'axe-hit', type: 'damage', text: '1d8+3' },
      { id: 'grip', type: 'damage', text: '1d12+3', label: 'Firm grip', alternative: true },
      { id: 'sparks', type: 'damage', text: '2d6' },
    ],
  },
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
    find: packFind(() => null, {}),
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

  it('puts alternative damage after the damage it replaces', () => {
    const [owned, unowned] = shownActions(
      contentOf([
        action('owned', { rolls: ['maul', 'two-hands'] }),
        action('unowned', { rolls: ['dex', 'con', 'two-hands', 'ash'] }),
      ]),
      english,
    );

    expect(damageText(owned!.checks[0]!.damage)).toBe('1d8+3 / Two hands 1d10+3');
    expect(damageText(unowned!.damage)).toBe('1d4 / Two hands 1d10+3');
  });

  it('keeps added damage behind the alternative it follows', () => {
    const [axe] = shownActions(contentOf([action('axe', { rolls: ['axe'] })]), english);

    expect(damageText(axe!.checks[0]!.damage)).toBe('1d8+3 / Firm grip 1d12+3 + 2d6');
  });

  it('takes the damage of the attack for a named roll, in the place of the named one', () => {
    const [axe] = shownActions(contentOf([action('axe', { rolls: ['axe', 'ash', 'grip'] })]), english);

    expect(damageText(axe!.checks[0]!.damage)).toBe('1d4 / Firm grip 1d12+3 + 1d8+3 + 2d6');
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

describe('Place of an action', () => {
  it('shows general actions in the general line only without rolls and uses', () => {
    const shown = shownActions(
      contentOf([
        action('dash', { general: true }),
        action('study', { general: true, rolls: ['look'] }),
        action('rest', { general: true, resource: 'breath' }),
        action('shove', { general: true, rolls: ['pot'] }),
        action('ash', { general: true, rolls: ['ash'] }),
        action('song'),
      ]),
      english,
    );

    expect(shown.map(placeOf)).toEqual(['general', 'feature', 'feature', 'attack', 'feature', 'feature']);
  });
});

describe('Damage text', () => {
  const part = (text: string, rest: Partial<RollDescription> = {}): RollDescription => ({
    id: text,
    type: 'damage',
    text,
    ...rest,
  });
  const twoHanded = part('1d10+3', { alternative: true, label: 'Two-handed' });

  it.each([
    ['added damage', [part('1d8+3'), part('1d6')], '1d8+3 + 1d6'],
    ['alternative damage', [part('1d8+3'), twoHanded], '1d8+3 / Two-handed 1d10+3'],
    ['both', [part('1d8+3'), twoHanded, part('1d6')], '1d8+3 / Two-handed 1d10+3 + 1d6'],
    ['a first damage marked alternative', [twoHanded, part('1d6')], '1d10+3 + 1d6'],
    ['no damage', [], null],
  ])('writes %s', (_, damage, text) => {
    expect(damageText(damage)).toBe(text);
  });
});

describe('Marks of actions', () => {
  const marks: NonNullable<SheetAction['marks']> = [
    { label: { en: 'Heavy' }, entry: 'x:rule:heavy' },
    { label: { en: 'Loud' }, description: { en: 'Everybody hears it.' } },
  ];
  const content = contentOf([action('maul', { range: { en: '5 ft.' }, marks }), action('song')]);

  it('takes range and marks in the language of the sheet', () => {
    const [maul, song] = shownActions(content, english);

    expect(maul).toMatchObject({
      isGeneral: false,
      range: '5 ft.',
      marks: [
        { label: 'Heavy', entry: 'x:rule:heavy' },
        { label: 'Loud', description: 'Everybody hears it.' },
      ],
    });
    expect(song).toMatchObject({ isGeneral: false, range: null, marks: [] });
  });

  it('stars only the marks with an entry, and only on an attack that is no row of a table of entries', () => {
    const [strike, song] = shownActions(
      contentOf([action('maul', { rolls: ['maul'], marks }), action('song', { marks })]),
      english,
    );
    const starred = (of: typeof strike, isEntryRow: boolean) => starredMarks(of!, isEntryRow).map(({ label }) => label);

    expect(starred(strike, false)).toEqual(['Heavy']);
    expect(starred(strike, true)).toEqual([]);
    expect(starred(song, false)).toEqual([]);
  });

  it('loads the entries of marks', () => {
    expect(usedEntries(content.character, content.data)).toEqual(['x:rule:heavy']);
  });
});
