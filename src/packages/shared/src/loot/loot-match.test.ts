import { describe, expect, it } from 'vitest';

import type { LinkTarget } from '../links/link-target';
import { articleTarget, compendiumTarget, translated, withForms } from '../test/link-fixtures';
import { createLootMatcher } from './loot-match';

const spear = translated(compendiumTarget('spear', 'Spear', 'weapon'), 'en', { de: 'Speer' });
const ring = translated(compendiumTarget('ring', 'Ring', 'item'), 'en', { de: 'Reif' });
const rings = compendiumTarget('rings', 'Ringe', 'item');
const staff = withForms(compendiumTarget('staff', 'Staff', 'weapon'), { wordForms: ['Staves'], listForms: ['St'] });
const toSwim = compendiumTarget('swim', 'Potion of Swimming', 'item');
const feather = compendiumTarget('feather', 'Smith’s  Feather', 'item');
const darts = compendiumTarget('darts', '3 Darts', 'item');
const amulet = compendiumTarget('amulet-a', 'Amulet', 'item');
const amuletElsewhere = translated(compendiumTarget('amulet-b', 'Charm', 'item'), 'en', { de: 'Amulet' });
const bless = compendiumTarget('bless', 'Bless', 'spell');
const article = articleTarget('town', 'Harbour');

const targets = [spear, ring, rings, staff, toSwim, feather, darts, amulet, amuletElsewhere, bless, article];
const match = createLootMatcher(targets, ['weapon', 'item', 'spell-book']);
const found = (text: string) => {
  const { count, targets } = match(text);
  return [count, ...targets.map(({ id }: LinkTarget) => id)];
};

describe('createLootMatcher', () => {
  it.each([
    ['Spear', [1, 'spear']],
    ['  speer ', [1, 'spear']],
    ['3 Speere', [3, 'spear']],
    ['3x Spear', [3, 'spear']],
    ['3 x Spear', [3, 'spear']],
    ['3× SPEER', [3, 'spear']],
    ['3 Spears', [3, 'spear']],
    ['10000 Spear', [10000, 'spear']],
    ['Staves', [1, 'staff']],
    ["smith's feather", [1, 'feather']],
    ['potion of  swimming', [1, 'swim']],
    ['3 Darts', [1, 'darts']],
    ['2 3 Darts', [2, 'darts']],
  ])('reads «%s»', (text, expected) => {
    expect(found(text)).toEqual(expected);
  });

  it.each(['', '2d6 gold', 'Spea', 'A spear', 'St', 'Bless', 'Harbour', '0 Spear', '10001 Spear', '3 gold'])(
    'finds nothing for «%s»',
    (text) => {
      expect(found(text)).toEqual([1]);
    },
  );

  it('takes a name before a word with an ending', () => {
    expect(found('Ringe')).toEqual([1, 'rings']);
    expect(found('Ring')).toEqual([1, 'ring']);
  });

  it('keeps every entry that has the name in any language', () => {
    expect(found('2 Amulet')).toEqual([2, 'amulet-a', 'amulet-b']);
  });

  it('finds nothing while no plugin says what loot is', () => {
    expect(createLootMatcher(targets, [])('Spear').targets).toEqual([]);
  });
});
