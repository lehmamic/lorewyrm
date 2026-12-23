import type { Choice, Grant } from '@lorewyrm/plugin-api';

import { type EntryFixture, entryFixture } from './compendium-fixtures';

type OptionRules = { data?: unknown; grants?: Grant[]; choices?: Choice[] };

function optionFixture(
  id: string,
  name: string,
  { data, grants, choices }: OptionRules = {},
  overrides: Partial<Record<string, unknown>> = {},
): EntryFixture {
  const json = (value: unknown) => (value === undefined ? null : JSON.stringify(value));
  return entryFixture({
    id: `dnd-2024:${id}`,
    type: id.split(':')[0],
    name,
    description: `The **story** of the ${name}.`,
    data: json(data),
    grants: json(grants),
    choices: json(choices),
    facets: [],
    ...overrides,
  });
}

export const reedGuardId = 'dnd-2024:class:reed-guard';
export const reedSeerId = 'dnd-2024:class:reed-seer';
export const lampKeeperId = 'dnd-2024:background:lamp-keeper';
export const tideWatcherId = 'dnd-2024:background:tide-watcher';

const classData = { savingThrows: ['str', 'con'], weaponProficiencies: ['simple', 'martial'] };

export function characterOptions(): EntryFixture[] {
  return [
    optionFixture('class:reed-guard', 'Reed Guard', {
      data: { ...classData, hitDie: 12 },
      choices: [
        { id: 'skills', type: 'pick', count: 2, from: { types: ['skill'] }, grantAs: 'proficiency' },
        {
          id: 'equipment',
          type: 'pick',
          label: { en: 'Starting equipment' },
          count: 1,
          options: [
            {
              id: 'a',
              label: { en: 'Package A' },
              grants: [
                { type: 'entry', entry: 'dnd-2024:armor:chain-mail' },
                { type: 'entry', entry: 'dnd-2024:weapon:reed-spear', quantity: 3 },
                { type: 'currency', currency: 'gp', amount: 4 },
              ],
            },
            { id: 'b', label: { en: 'Package B' }, grants: [{ type: 'currency', currency: 'gp', amount: 90 }] },
          ],
        },
      ],
    }),
    optionFixture('class:reed-seer', 'Reed Seer', { data: { ...classData, hitDie: 6, spellcastingAbility: 'wis' } }),
    optionFixture('weapon:reed-spear', 'Reed Spear'),
    optionFixture('background:lamp-keeper', 'Lamp Keeper', {
      grants: [{ type: 'entry', entry: 'dnd-2024:feat:steady-hands' }],
      choices: [
        {
          id: 'ability-scores',
          type: 'assign',
          label: { en: 'Ability bonus' },
          targets: ['str', 'dex', 'con'],
          patterns: [[2, 1]],
        },
      ],
    }),
    optionFixture('feat:steady-hands', 'Steady Hands', {
      choices: [
        {
          id: 'charm',
          type: 'pick',
          label: { en: 'Lucky charm' },
          count: 1,
          options: [
            { id: 'coin', label: { en: 'Coin' } },
            { id: 'shell', label: { en: 'Shell' } },
          ],
        },
      ],
    }),
  ];
}

export const lockedBackground = optionFixture(
  'background:tide-watcher',
  'Tide Watcher',
  {},
  {
    description: null,
    restricted: true,
  },
);
