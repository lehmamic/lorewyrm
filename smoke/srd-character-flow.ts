import { expect, type Locator, type Page } from '@playwright/test';

import { assign, characterFlowSeed, expectStep, next } from './character-flow';
import type { SmokeGraphQLSeed, SmokeRecordedMutation } from './smoke-graphql-store';
import { closeDetails, expectDetails } from './tool-panel';

const characterName = 'Brother Tam';

export const srdCharacterFlowSeed: SmokeGraphQLSeed = { ...characterFlowSeed, compendium: [] };

async function pickOne(choice: Locator) {
  const radios = choice.getByRole('radio');
  if ((await radios.count()) === 0 || (await choice.getByRole('radio', { checked: true }).count()) > 0) {
    return false;
  }
  await radios.first().click();
  return true;
}

async function pickSeveral(choice: Locator) {
  const counter = /(\d+) of (\d+) chosen/.exec(await choice.innerText());
  if (!counter || counter[1] === counter[2]) {
    return false;
  }
  await choice.getByRole('checkbox', { checked: false, disabled: false }).first().click();
  return true;
}

export async function makeEveryChoice(page: Page) {
  const choices = page.locator('fieldset');
  await expect(choices.first()).toBeVisible();
  for (let hasPicked = true; hasPicked;) {
    hasPicked = false;
    for (let index = 0; index < (await choices.count()) && !hasPicked; index += 1) {
      const choice = choices.nth(index);
      hasPicked = (await pickOne(choice)) || (await pickSeveral(choice));
    }
  }
}

export async function createSrdCleric(page: Page) {
  const areas = page.getByRole('navigation', { name: 'Areas' });
  await areas.getByRole('link', { name: /characters/i }).click();
  await page.getByRole('button', { name: 'Create character' }).click();
  await page.getByRole('dialog', { name: 'New character' }).getByRole('button', { name: 'Create character' }).click();

  await expectStep(page, 'Class');
  await expect(page.getByRole('radio')).toHaveCount(12);
  await next(page, 'Origin: Background');
  await page.getByRole('radio', { name: 'Acolyte' }).click();
  await assign(page, 'Ability Scores', { Wisdom: '+2', Charisma: '+1' });
  await next(page, 'Origin: Species');
  await page.getByRole('radio', { name: 'Dwarf' }).click();

  await page
    .getByRole('list', { name: 'Steps' })
    .getByRole('button', { name: /Class.*open points/ })
    .click();
  await expect(page.getByText('Choose a class.')).toBeVisible();
  await page.getByRole('radio', { name: 'Cleric' }).click();
  await expect(page.getByRole('region', { name: 'Cleric' })).toContainText('Wisdom, Charisma');
  await makeEveryChoice(page);

  await page
    .getByRole('list', { name: 'Steps' })
    .getByRole('button', { name: /Species/ })
    .click();
  await next(page, 'Ability Scores');
  await page.getByRole('radio', { name: 'Standard array' }).click();
  await assign(page, 'Standard array', {
    Strength: '14',
    Dexterity: '10',
    Constitution: '13',
    Intelligence: '8',
    Wisdom: '15',
    Charisma: '12',
  });
  await expect(page.getByRole('group', { name: 'Standard array' })).toContainText('+2 Acolyte');

  await next(page, 'Skills');
  await expect(page.getByRole('group', { name: 'Already yours' }).first()).toContainText('Insight');
  await makeEveryChoice(page);
  await next(page, 'Equipment');
  await makeEveryChoice(page);
  await next(page, 'Spells');
  await page.getByRole('button', { name: 'Details of Bless', exact: true }).first().click();
  await expect(await expectDetails(page, 'Bless')).toContainText('You bless up to three creatures');
  await closeDetails(page);
  await makeEveryChoice(page);
  await next(page, 'Details');
  await next(page, 'Review');

  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.getByRole('button', { name: /Give the character a name to finish/ }).click();
  await page.keyboard.type(characterName);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: characterName })).toBeVisible();
}

async function expectAbility(page: Page, name: string, texts: readonly (string | RegExp)[]) {
  const block = page.getByRole('group', { name, exact: true });
  for (const text of texts) {
    await expect(block).toContainText(text);
  }
}

export async function readSheetAndLevelUp(page: Page) {
  await expectAbility(page, 'Wisdom', ['Score 17', /proficient\s*Saving throw\s*\+5/, /proficient\s*Insight\s*\+5/]);
  await expectAbility(page, 'Strength', ['Score 14', /not proficient\s*Saving throw\s*\+2/]);
  await expect(page.getByText(/System Reference Document 5\.2\.1/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Level up' }).click();
  await expectStep(page, 'Hit Points');
  await page.getByRole('radio', { name: /Average/ }).click();
  await next(page, 'Features');
  await expect(page.getByRole('region', { name: 'Channel Divinity' })).toBeVisible();
  await next(page, 'Spells');
  await makeEveryChoice(page);
  await next(page, 'Review');
  await expect(page.getByRole('region', { name: 'At a glance' })).toContainText(/Hit Dice\s*2d8/);
  await expect(page.getByRole('region', { name: 'Hit Points', exact: true })).toContainText('Average');
  await expect(page.getByRole('region', { name: 'Features', exact: true })).toContainText('Channel Divinity');
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: characterName })).toBeVisible();
  await expect(page.getByText('Level 2', { exact: true })).toBeVisible();
}

export function expectSrdFlowMutations(mutations: SmokeRecordedMutation[], unexpected: string[]) {
  expect(unexpected, 'unexpected GraphQL calls').toEqual([]);
  expect(mutations.filter(({ name }) => name === 'completeCharacterWorkflow')).toHaveLength(2);
}
