import { join } from 'node:path';

import { expect, type Page } from '@playwright/test';

import { repositoryRoot } from './paths';
import { readBuiltPlugin } from './plugin-worker';
import type { SmokeCompendiumEntry, SmokeGraphQLSeed, SmokeRecordedMutation } from './smoke-graphql-store';
import { closeDetails, expectDetails } from './tool-panel';

const ruleSystem = { id: 'dnd-2024', name: 'D&D 2024' };
const campaignName = 'The Reed Coast';
const characterName = 'Wren';
const lockedBackground = 'Owl Archivist';

const plugin = readBuiltPlugin(join(repositoryRoot, 'src/systems/dnd-2024'));

function option(
  id: string,
  name: string,
  details: Pick<SmokeCompendiumEntry, 'tags' | 'rules'> & { isLocked?: boolean } = {},
): SmokeCompendiumEntry {
  return {
    id: `${ruleSystem.id}:${id}`,
    systemId: ruleSystem.id,
    type: id.split(':')[0]!,
    name,
    description: `The tale of the **${name}**.`,
    rolls: [],
    isLocked: false,
    ...details,
  };
}

export const characterFlowSeed: SmokeGraphQLSeed = {
  ruleSystems: [{ ...ruleSystem, status: 'ACTIVE', officialSettings: [] }],
  rulePlugins: [
    {
      systemId: ruleSystem.id,
      version: plugin.manifest.version,
      manifest: JSON.stringify(plugin.manifest),
      script: plugin.script,
      pack: JSON.stringify(plugin.pack),
    },
  ],
  campaigns: [
    {
      newWorld: { kind: 'OWN', name: 'Aerthos', appearance: { color: 'EMERALD', coverImageId: null } },
      kind: 'CAMPAIGN',
      name: campaignName,
      ruleSystemId: ruleSystem.id,
      startLevel: 1,
      party: { name: null, plannedPlayers: [] },
      rhythm: { kind: 'BY_ARRANGEMENT', slots: [] },
      appearance: { color: 'INDIGO', coverImageId: null },
    },
  ],
  compendium: [
    option('class:reed-mage', 'Reed Mage', {
      rules: {
        data: { hitDie: 8, savingThrows: ['int', 'wis'], weaponProficiencies: ['simple'], spellcastingAbility: 'int' },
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
                  { type: 'entry', entry: 'dnd-2024:armor:leather' },
                  { type: 'entry', entry: 'dnd-2024:weapon:dagger', quantity: 2 },
                  { type: 'currency', currency: 'gp', amount: 8 },
                ],
              },
              { id: 'b', label: { en: 'Package B' }, grants: [{ type: 'currency', currency: 'gp', amount: 75 }] },
            ],
          },
          {
            id: 'cantrips',
            type: 'pick',
            label: { en: 'Cantrips' },
            count: 1,
            from: { types: ['spell'], tags: ['reed-mage', 'cantrip'] },
            grantAs: 'cantrip',
          },
        ],
      },
    }),
    option('background:lamp-keeper', 'Lamp Keeper', {
      rules: {
        grants: [{ type: 'entry', entry: 'dnd-2024:feat:steady-hands' }],
        choices: [
          {
            id: 'ability-scores',
            type: 'assign',
            label: { en: 'Ability bonus' },
            targets: ['dex', 'con', 'int'],
            patterns: [[1, 1, 1]],
          },
        ],
      },
    }),
    option('background:owl-archivist', lockedBackground, { isLocked: true }),
    option('feat:steady-hands', 'Steady Hands', { tags: ['origin'] }),
    option('species:marshling', 'Marshling', {
      rules: { grants: [{ type: 'value', target: 'speed.walk', amount: 30, mode: 'set' }] },
    }),
    option('spell:reed-spark', 'Reed Spark', { tags: ['reed-mage', 'cantrip'] }),
    option('spell:tide-wall', 'Tide Wall', { tags: ['reed-mage', 'level-1'] }),
  ],
};

export async function expectStep(page: Page, name: string) {
  await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible();
}

export async function next(page: Page, step: string) {
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expectStep(page, step);
}

export async function assign(page: Page, choice: string, numbers: Record<string, string>) {
  const group = page.getByRole('group', { name: choice });
  for (const [ability, number] of Object.entries(numbers)) {
    await group.getByRole('combobox', { name: ability }).click();
    await page.getByRole('option', { name: number, exact: true }).first().click();
  }
}

export async function createAndAssignCharacter(page: Page) {
  const areas = page.getByRole('navigation', { name: 'Areas' });
  await areas.getByRole('link', { name: /characters/i }).click();
  await page.getByRole('button', { name: 'Create character' }).click();
  const dialog = page.getByRole('dialog', { name: 'New character' });
  await dialog.getByRole('button', { name: 'Create character' }).click();

  const values = page.getByRole('complementary', { name: 'Your character' });
  await expectStep(page, 'Class');
  await expect(values).toContainText('The values appear here after your first choice.');
  await page.getByRole('radio', { name: 'Reed Mage' }).click();
  await expect(page.getByRole('region', { name: 'Reed Mage' })).toContainText('The tale of the Reed Mage.');
  await expect(values).toContainText(/Hit points\s*7/i);

  await next(page, 'Origin: Background');
  await expect(page.getByRole('radio', { name: 'Soldier' })).toBeVisible();
  await expect(page.getByText(lockedBackground)).toHaveCount(0);
  await page.getByRole('radio', { name: 'Lamp Keeper' }).click();
  await assign(page, 'Ability bonus', { Dexterity: '+1', Constitution: '+1', Intelligence: '+1' });

  await next(page, 'Origin: Species');
  await page.getByRole('radio', { name: 'Marshling' }).click();

  await next(page, 'Ability Scores');
  await page.getByRole('radio', { name: 'Standard array' }).click();
  await assign(page, 'Standard array', {
    Strength: '8',
    Dexterity: '14',
    Constitution: '13',
    Intelligence: '15',
    Wisdom: '12',
    Charisma: '10',
  });
  await expect(values).toContainText(/Hit points\s*10/i);
  await expect(values).toContainText(/Spell save DC\s*13/i);

  await next(page, 'Skills');
  for (const name of ['Arcana', 'History', 'Dwarvish', 'Elvish']) {
    await page.getByRole('checkbox', { name: new RegExp(`^${name}`) }).click();
  }

  await next(page, 'Equipment');
  const packageA = page.getByRole('radio', { name: 'Package A' });
  await expect(packageA).toContainText(/Dagger ×2, 8 GP/);
  await packageA.click();
  await expect(values).toContainText(/Armor Class\s*13/);

  await next(page, 'Spells');
  await expect(page.getByText('Tide Wall')).toHaveCount(0);
  await page.getByRole('button', { name: 'Details of Reed Spark' }).click();
  await expect(await expectDetails(page, 'Reed Spark')).toContainText('The tale of the Reed Spark.');
  await closeDetails(page);
  await page.getByRole('radio', { name: 'Reed Spark' }).click();

  await next(page, 'Details');
  await page.getByRole('textbox', { name: 'Character name' }).fill(characterName);
  await page.getByRole('textbox', { name: 'Appearance' }).fill('Tall, with a lantern');

  await next(page, 'Review');
  const summary = page.getByRole('region', { name: 'At a glance' });
  await expect(summary).toContainText(/Hit Points\s*10 \(Maximum\)/);
  await expect(summary).toContainText(/Hit Dice\s*1d8/);
  await expect(summary).toContainText(/Armor Class\s*13/);
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Class', exact: true })).toContainText('Reed Mage');
  await expect(page.getByRole('region', { name: 'Equipment', exact: true })).toContainText(/Dagger ×2, 8 GP/);
  await page.getByRole('button', { name: 'Change Details' }).click();
  await expectStep(page, 'Details');
  await next(page, 'Review');
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('heading', { level: 1, name: characterName })).toBeVisible();

  await areas.getByRole('link', { name: 'Campaigns' }).click();
  await page
    .getByRole('link', { name: new RegExp(campaignName) })
    .first()
    .click();
  await page.getByRole('navigation', { name: 'Campaign modes' }).getByRole('link', { name: 'Characters' }).click();
  await page.getByRole('button', { name: 'Assign my character' }).click();
  const assignment = page.getByRole('dialog', { name: 'Assign my character' });
  await assignment.getByRole('combobox', { name: 'Character' }).click();
  await page.getByRole('option', { name: characterName }).click();
  await assignment.getByRole('button', { name: 'Assign character' }).click();
  await expect(page.getByRole('list', { name: 'Characters' })).toContainText(characterName);
}

export async function playAndLevelUp(page: Page) {
  await page.getByRole('list', { name: 'Characters' }).getByRole('link', { name: characterName, exact: true }).click();
  const hitPoints = page.getByRole('progressbar', { name: 'Hit Points' });
  await expect(hitPoints).toHaveAttribute('aria-valuetext', '10 of 10');

  await page.getByRole('spinbutton', { name: 'Amount' }).fill('4');
  await page.getByRole('button', { name: 'Damage' }).click();
  await expect(hitPoints).toHaveAttribute('aria-valuetext', '6 of 10');

  await page.getByRole('tab', { name: 'Inventory' }).click();
  await expect(page.getByRole('region', { name: 'Overview' })).toContainText(/Armor Class\s*13/);
  await page.getByRole('switch', { name: 'Equip Leather Armor' }).click();
  await expect(page.getByRole('region', { name: 'Overview' })).toContainText(/Armor Class\s*12/);

  await page.getByRole('button', { name: 'Level up' }).click();
  await expectStep(page, 'Hit Points');
  await page.getByRole('radio', { name: /Average/ }).click();
  await next(page, 'Features');
  await next(page, 'Review');
  await page.getByRole('button', { name: 'Finish' }).click();

  await expect(page.getByRole('heading', { level: 1, name: characterName })).toBeVisible();
  await expect(hitPoints).toHaveAttribute('aria-valuetext', '13 of 17');
  await expect(page.getByText('Level 2', { exact: true })).toBeVisible();
}

export function expectCharacterFlowMutations(mutations: SmokeRecordedMutation[], unexpected: string[]) {
  expect(unexpected, 'unexpected GraphQL calls').toEqual([]);
  expect([...new Set(mutations.map((mutation) => mutation.name))]).toEqual([
    'startOwnCharacter',
    'saveCharacterDraft',
    'completeCharacterWorkflow',
    'assignCharacter',
    'changeCharacterPlay',
    'startCharacterWorkflow',
  ]);
  expect(mutations[0]!.variables).toEqual({ input: { ruleSystemId: ruleSystem.id } });

  const assignment = mutations.findIndex((mutation) => mutation.name === 'assignCharacter');
  const saved = mutations
    .slice(0, assignment)
    .filter((mutation) => mutation.name === 'saveCharacterDraft')
    .at(-1)!.variables;
  const { name, state } = saved.input as { name: string; state: string };
  expect(name).toBe(characterName);
  expect(JSON.parse(state)).toMatchObject({
    entries: [
      { id: 'dnd-2024:class:reed-mage' },
      { id: 'dnd-2024:background:lamp-keeper' },
      { id: 'dnd-2024:species:marshling' },
    ],
    choices: {
      'dnd-2024:class:reed-mage#equipment': { options: ['a'] },
      'dnd-2024:class:reed-mage#cantrips': { entries: ['dnd-2024:spell:reed-spark'] },
    },
    data: { details: { appearance: 'Tall, with a lantern' } },
  });
  expect(mutations[assignment]!.variables).toEqual({
    input: { id: 'smoke-character-1', campaignId: 'smoke-campaign-1' },
  });
}
