import { join } from 'node:path';

import { expect, type Page } from '@playwright/test';

import { repositoryRoot } from './paths';
import { readBuiltPlugin } from './plugin-worker';
import type { SmokeGraphQLSeed, SmokeRecordedMutation } from './smoke-graphql-store';

export const flowWorldName = 'Aerthos';
export const flowCampaignName = 'The Sunken Crown';

const flowRuleSystem = { id: 'mausritter', name: 'Smoke Rules' };
const flowEntry = { name: 'Rope Climb', roll: 'Climb' };
const flowOpponent = { id: 'mausritter:creature:barn-owl', name: 'Barn Owl' };
const flowSceneName = 'The flooded cellar';
const flowEncounterTitle = 'Encounter 1';
const flowLockedEntry = { id: 'mausritter:rule:owl-secret', name: 'Owl Secret' };

const flowPlugin = readBuiltPlugin(join(repositoryRoot, 'src/packages/system-api/fixtures/plugins/mausritter'));

export const flowSeed: SmokeGraphQLSeed = {
  ruleSystems: [
    { id: 'dnd-2024', name: 'D&D 2024', status: 'ACTIVE', officialSettings: ['Eberron'] },
    { id: flowRuleSystem.id, name: flowRuleSystem.name, status: 'ACTIVE', officialSettings: [] },
  ],
  rulePlugins: [
    {
      systemId: flowRuleSystem.id,
      version: flowPlugin.manifest.version,
      manifest: JSON.stringify(flowPlugin.manifest),
      script: flowPlugin.script,
      pack: JSON.stringify(flowPlugin.pack),
    },
  ],
  compendium: [
    {
      id: 'mausritter:rule:rope-climb',
      systemId: flowRuleSystem.id,
      type: 'rule',
      name: flowEntry.name,
      description: 'A mouse climbs a rope.',
      rolls: [
        { label: flowEntry.roll, dice: '1d20', roll: { id: 'climb', type: 'roll-under', stat: 'dex', dice: '1d20' } },
      ],
      isLocked: false,
    },
    {
      ...flowOpponent,
      systemId: flowRuleSystem.id,
      type: 'creature',
      description: 'It hunts by night.',
      rolls: [],
      isLocked: false,
    },
    {
      ...flowLockedEntry,
      systemId: flowRuleSystem.id,
      type: 'rule',
      description: 'Only in a locked book.',
      rolls: [],
      isLocked: true,
    },
  ],
};

export async function createWorldAndCampaign(page: Page) {
  await expect(page.getByText('Start your first campaign')).toBeVisible();

  await page.getByRole('link', { name: 'New world' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New world' })).toBeVisible();
  await page.getByRole('textbox', { name: /^Name/ }).fill(flowWorldName);
  await page.getByRole('button', { name: 'Create world' }).click();
  await expect(page.getByRole('heading', { level: 1, name: flowWorldName })).toBeVisible();

  await openDashboard(page);
  await page.getByRole('link', { name: 'New campaign' }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'New campaign' })).toBeVisible();

  await page.getByRole('combobox', { name: /World/ }).click();
  await page.getByRole('option', { name: flowWorldName }).click();
  await page.getByRole('button', { name: 'Next' }).click();

  await page.getByRole('textbox', { name: /^Name/ }).fill(flowCampaignName);
  await page.getByRole('combobox', { name: /Rule system/ }).click();
  await page.getByRole('option', { name: flowRuleSystem.name }).click();
  await expect(page.getByRole('combobox', { name: /Rule system/ })).toHaveText(flowRuleSystem.name);
  await page.getByRole('button', { name: 'Next' }).click();

  await expect(page.getByRole('heading', { level: 2, name: 'Party' })).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();

  await expect(page.getByRole('heading', { level: 2, name: 'Rhythm' })).toBeVisible();
  await page.getByRole('button', { name: 'Create campaign' }).click();
  await expect(page.getByRole('heading', { level: 1, name: flowCampaignName })).toBeVisible();

  await openDashboard(page);
  const worlds = page.getByRole('region', { name: 'Worlds' });
  await expect(worlds.getByRole('link', { name: new RegExp(flowWorldName) })).toBeVisible();

  const campaignCard = page.getByRole('region', { name: 'I lead' }).getByRole('link', { name: /The Sunken Crown/ });
  await expect(campaignCard).toBeVisible();
  await expect(campaignCard).toContainText(flowWorldName);
  await expect(campaignCard).toContainText(flowRuleSystem.name);
}

export async function createSession(page: Page) {
  await page
    .getByRole('region', { name: 'I lead' })
    .getByRole('link', { name: /The Sunken Crown/ })
    .click();
  await page.getByRole('navigation', { name: 'Campaign modes' }).getByRole('link', { name: 'Sessions' }).click();
  await page.getByRole('button', { name: 'New session' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Session 1' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Status: Draft' })).toBeVisible();

  await openDashboard(page);
  const upcoming = page.getByRole('list', { name: 'Upcoming sessions' });
  await expect(upcoming.getByRole('link', { name: /Session 1/ })).toBeVisible();
}

export async function buildEncounter(page: Page) {
  await page
    .getByRole('region', { name: 'I lead' })
    .getByRole('link', { name: /The Sunken Crown/ })
    .click();
  const modes = page.getByRole('navigation', { name: 'Campaign modes' });
  await modes.getByRole('link', { name: 'Articles' }).click();
  await page.getByRole('button', { name: 'New article' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'New article' });
  await dialog.getByRole('textbox', { name: /^Name/ }).fill(flowSceneName);
  await dialog.getByRole('combobox', { name: 'Category' }).click();
  await page.getByRole('option', { name: 'Scene', exact: true }).click();
  await dialog.getByRole('button', { name: 'Create article' }).click();
  await expect(page.getByRole('heading', { level: 2, name: flowSceneName })).toBeVisible();

  await modes.getByRole('link', { name: 'Encounters' }).click();
  await page.getByRole('button', { name: 'New encounter' }).click();
  await expect(page.getByRole('heading', { level: 2, name: flowEncounterTitle })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Mira · Level 3/ })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Add opponents and allies' }).click();
  await page.getByRole('option', { name: new RegExp(flowOpponent.name) }).click();
  const difficulty = page.getByRole('region', { name: 'Difficulty' });
  await expect(difficulty.getByRole('status')).toHaveText('Low · 100 XP');
  const opponent = page.getByRole('listitem', { name: flowOpponent.name });
  await opponent.getByRole('button', { name: 'One more' }).click();
  await expect(difficulty.getByRole('status')).toHaveText('Moderate · 200 XP');

  await page.getByRole('button', { name: 'Scene', exact: true }).click();
  await page.getByRole('option', { name: flowSceneName }).click();
  await expect(page.getByRole('link', { name: `Open ${flowSceneName}` })).toBeVisible();
  await page.getByRole('button', { name: 'Session', exact: true }).click();
  await page.getByRole('option', { name: 'Session 1' }).click();
  await expect(page.getByRole('link', { name: 'Open Session 1' })).toBeVisible();

  for (const [target, heading] of [
    [`Open ${flowSceneName}`, flowSceneName],
    ['Open Session 1', 'Session 1'],
  ] as const) {
    await page.getByRole('link', { name: target }).click();
    await expect(page.getByRole('heading', { level: 2, name: heading })).toBeVisible();
    const linked = page.getByRole('region', { name: 'Encounters' });
    await expect(linked.getByRole('button', { name: 'Difficulty: Moderate · 200 XP' })).toBeVisible();
    await linked.getByRole('link', { name: flowEncounterTitle }).click();
    await expect(page.getByRole('heading', { level: 2, name: flowEncounterTitle })).toBeVisible();
  }

  await openDashboard(page);
}

export async function rollFromCompendium(page: Page) {
  await page
    .getByRole('region', { name: 'I lead' })
    .getByRole('link', { name: /The Sunken Crown/ })
    .click();
  await page.getByRole('navigation', { name: 'Campaign modes' }).getByRole('link', { name: 'Compendium' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Compendium' })).toBeVisible();
  await expect(page.getByText(flowLockedEntry.name)).toHaveCount(0);

  await page.getByRole('searchbox', { name: 'Search the compendium' }).fill(flowLockedEntry.name);
  await expect(page.getByText('No entries found')).toBeVisible();
  await page.getByRole('button', { name: 'Reset the search' }).click();

  await page.getByRole('link', { name: flowEntry.name }).click();
  await expect(page.getByRole('heading', { level: 1, name: flowEntry.name })).toBeVisible();
  await page.getByRole('button', { name: `Roll ${flowEntry.roll}: 1d20` }).click();
  await expect(page.getByRole('status')).toHaveText(/^Climb 1d20: ([1-9]|1\d|20) \u00b7 \1 \u00b7 Failure$/);

  await page.keyboard.press('ControlOrMeta+p');
  const commands = page.getByRole('dialog', { name: 'Command bar' });
  await commands.getByRole('combobox').fill(`#${flowLockedEntry.name}`);
  await expect(commands.getByRole('status')).toHaveText('Nothing found. Try another name.');
  await commands.getByRole('combobox').fill('#rope');
  await expect(commands.getByRole('option', { name: new RegExp(flowEntry.name) })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(commands).toBeHidden();
}

export function expectFlowMutations(mutations: SmokeRecordedMutation[], unexpected: string[]) {
  expect(unexpected, 'unexpected GraphQL calls').toEqual([]);
  expect(mutations.map((mutation) => mutation.name)).toEqual([
    'createWorld',
    'createCampaign',
    'createSession',
    'createArticle',
    'createEncounter',
    'changeEncounterCombatants',
    'changeEncounterCombatants',
    'linkEncounterToScene',
    'linkEncounterToSession',
  ]);

  const [createWorld, createCampaign, createdSession, createdScene, , , changedCombatants, toScene, toSession] =
    mutations;
  expect(createWorld.variables).toMatchObject({ world: { kind: 'OWN', name: flowWorldName } });
  expect(createCampaign.variables).toMatchObject({
    input: { worldId: 'smoke-world-1', newWorld: null, name: flowCampaignName, ruleSystemId: flowRuleSystem.id },
  });
  expect(createdSession.variables).toMatchObject({
    input: { campaignId: 'smoke-campaign-1', title: 'Session 1', date: null },
  });
  expect(createdScene.variables).toMatchObject({ name: flowSceneName, category: 'SCENE' });
  expect(changedCombatants.variables).toMatchObject({
    input: { id: 'smoke-encounter-1', combatants: [{ entryId: flowOpponent.id, side: 'ENEMY', quantity: 2 }] },
  });
  expect(toScene.variables).toMatchObject({ input: { id: 'smoke-encounter-1', sceneId: 'smoke-article-1' } });
  expect(toSession.variables).toMatchObject({ input: { id: 'smoke-encounter-1', sessionId: 'smoke-session-1' } });
}

async function openDashboard(page: Page) {
  await page.getByRole('navigation', { name: 'Areas' }).getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Welcome/ })).toBeVisible();
}
