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
const flowNextSceneName = 'The old sluice';
const flowCondition = 'if they follow the water';
const flowLiveNote = 'The miller lied about the keys';
const flowNpcName = 'Mother Fog';
const flowEncounterTitle = 'Encounter 1';
const flowLockedEntry = { id: 'mausritter:rule:owl-secret', name: 'Owl Secret' };

const flowPlugin = readBuiltPlugin(join(repositoryRoot, 'src/packages/plugin-api/fixtures/plugins/mausritter'));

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
  await openPlanning(page, 'Articles');
  await page.getByRole('button', { name: 'New article' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'New article' });
  await dialog.getByRole('textbox', { name: /^Name/ }).fill(flowSceneName);
  await dialog.getByRole('combobox', { name: 'Category' }).click();
  await page.getByRole('option', { name: 'Scene', exact: true }).click();
  await dialog.getByRole('button', { name: 'Create article' }).click();
  await expect(page.getByRole('heading', { level: 2, name: flowSceneName })).toBeVisible();

  await openPlanning(page, 'Encounters');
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

  await page.getByRole('switch', { name: 'Played', exact: true }).click();
  const listed = page.getByRole('list', { name: 'Encounters' });
  await expect(listed.getByRole('link', { name: new RegExp(flowEncounterTitle) })).toContainText('Played');
  await expect(listed.getByRole('link', { name: `Scene: ${flowSceneName}` })).toBeVisible();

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

export async function runSession(page: Page) {
  await page
    .getByRole('region', { name: 'I lead' })
    .getByRole('link', { name: /The Sunken Crown/ })
    .click();
  const modes = page.getByRole('navigation', { name: 'Campaign modes' });
  await openPlanning(page, 'Articles');
  await page.getByRole('treeitem', { name: flowSceneName }).click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('button', { name: 'Add next scene' }).click();
  await page.getByRole('button', { name: 'Next scene 1', exact: true }).click();
  await page.keyboard.type(flowNextSceneName);
  await page.getByRole('option', { name: new RegExp(flowNextSceneName) }).click();
  await expect(page.getByRole('button', { name: 'Next scene 1', exact: true })).toHaveText(flowNextSceneName);
  await page.getByRole('textbox', { name: 'Condition for next scene 1' }).fill(flowCondition);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('heading', { level: 2, name: flowSceneName })).toBeVisible();

  await modes.getByRole('link', { name: 'Sessions' }).click();
  await page
    .getByRole('link', { name: /Session 1/ })
    .first()
    .click();
  await page.getByRole('link', { name: 'Run session' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'No scene yet' })).toBeVisible();
  await page.getByRole('button', { name: 'Other scene' }).click();
  await page.getByRole('option', { name: flowSceneName }).click();
  await expect(page.getByRole('heading', { level: 2, name: flowSceneName })).toBeVisible();
  await page
    .getByRole('region', { name: 'Where to' })
    .getByRole('button', { name: new RegExp(`${flowNextSceneName}.*${flowCondition}`) })
    .click();

  const expectPath = async () => {
    await expect(page.getByRole('heading', { level: 2, name: flowNextSceneName })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Scenes that lead here' })).toContainText('Came from here');
    await expect(page.getByRole('list', { name: 'Path so far' }).getByRole('listitem')).toHaveText([
      flowSceneName,
      flowNextSceneName,
    ]);
  };
  await expectPath();
  const notes = page.getByRole('region', { name: 'Live notes' });
  await notes.getByRole('textbox', { name: 'Notes of this session' }).fill(flowLiveNote);
  await expect(notes.getByRole('status')).toHaveText('Saving…');
  await expect(notes.getByRole('status')).toHaveText('Saved');
  await page.reload();
  await expectPath();

  await page.getByRole('button', { name: `Run initiative: ${flowEncounterTitle}` }).click();
  await page.getByRole('button', { name: 'Start the fight' }).click();
  await page.getByRole('button', { name: 'Roll initiative' }).click();
  const initiative = page.getByRole('spinbutton', { name: `Initiative of ${flowOpponent.name}` });
  await expect(initiative).toHaveValue(/^\d+$/);
  await initiative.fill('30');
  await initiative.press('Enter');
  const partyInitiative = page.getByRole('spinbutton', { name: 'Initiative of Mira' });
  await partyInitiative.fill('5');
  await partyInitiative.press('Enter');

  await page.getByRole('button', { name: 'Start round 1' }).click();
  await expect(page.getByText(`Round 1 · ${flowOpponent.name}`)).toBeVisible();
  const owl = page.getByRole('listitem', { name: `${flowOpponent.name} 1` });
  await owl.getByRole('spinbutton', { name: /^Damage or healing/ }).fill('4');
  await owl.getByRole('button', { name: /^Damage / }).click();
  await expect(owl.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '6 of 10');
  await page.getByRole('button', { name: 'Next turn' }).click();
  await expect(page.getByText('Round 1 · Mira')).toBeVisible();
  await page.getByRole('button', { name: 'Next turn' }).click();
  await expect(page.getByText(`Round 2 · ${flowOpponent.name}`)).toBeVisible();
  await expect(page.getByRole('button', { name: 'End fight' })).toBeEnabled();

  await openDashboard(page);
}

export async function writeSessionLog(page: Page) {
  await page
    .getByRole('region', { name: 'I lead' })
    .getByRole('link', { name: /The Sunken Crown/ })
    .click();
  await page.getByRole('navigation', { name: 'Campaign modes' }).getByRole('link', { name: 'Sessions' }).click();
  await page
    .getByRole('link', { name: /Session 1/ })
    .first()
    .click();
  const logs = page.getByRole('region', { name: 'Session log' });
  await logs.getByRole('button', { name: 'Write log' }).click();

  const editor = logs.getByRole('form', { name: 'New game master log' });
  const text = editor.getByRole('textbox', { name: 'Text' });
  await expect(text).toContainText(flowSceneName);
  await expect(text).toContainText(flowNextSceneName);
  await expect(text).not.toContainText(flowLiveNote);
  await expect(editor.getByRole('textbox', { name: 'Secret part' })).toContainText(flowLiveNote);
  await editor.getByRole('button', { name: 'Save' }).click();

  const entry = logs.getByRole('article', { name: 'Game master log' });
  await expect(entry).toContainText('Visible after the session');
  await expect(entry.getByRole('region', { name: 'Secret part' })).toContainText(flowLiveNote);

  await openDashboard(page);
}

export async function createNpc(page: Page) {
  await page
    .getByRole('region', { name: 'I lead' })
    .getByRole('link', { name: /The Sunken Crown/ })
    .click();
  await openPlanning(page, 'NPCs');
  await page.getByRole('button', { name: 'New NPC' }).click();
  const dialog = page.getByRole('dialog', { name: 'New NPC' });
  await dialog.getByRole('textbox', { name: /^Name/ }).fill(flowNpcName);
  await dialog.getByRole('button', { name: 'Create NPC' }).click();
  await expect(page.getByRole('heading', { level: 2, name: flowNpcName })).toBeVisible();
  const list = page.getByRole('list', { name: 'NPCs' });
  await expect(list.getByRole('link')).toHaveText([new RegExp(flowNpcName)]);

  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Change status: Published' })).toBeFocused();
  await expect(list.getByRole('link')).toHaveText([/Published/]);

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
  await expect(page.getByRole('main').getByRole('status')).toHaveText(
    /^Climb 1d20: ([1-9]|1\d|20) \u00b7 \1 \u00b7 Failure$/,
  );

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
  const names = mutations.map((mutation) => mutation.name);
  expect(names.filter((name, index) => name !== 'changeSessionFight' || name !== names[index - 1])).toEqual([
    'createWorld',
    'createCampaign',
    'createSession',
    'createArticle',
    'createEncounter',
    'changeEncounterCombatants',
    'changeEncounterCombatants',
    'linkEncounterToScene',
    'linkEncounterToSession',
    'setEncounterPlayed',
    'createArticle',
    'updateArticle',
    'changeSessionPath',
    'changeSessionPath',
    'changeSessionNotes',
    'startSessionFight',
    'changeSessionFight',
    'addSessionLog',
    'createArticle',
    'setArticleStatus',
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

  expect(mutations.filter(({ name }) => name === 'changeSessionPath').at(-1)?.variables).toMatchObject({
    input: { id: 'smoke-session-1', steps: [{ sceneId: 'smoke-article-1' }, { sceneId: 'smoke-article-2' }] },
  });
  expect(mutations.find(({ name }) => name === 'changeSessionNotes')?.variables).toMatchObject({
    input: { id: 'smoke-session-1', notes: flowLiveNote },
  });
  expect(mutations.find(({ name }) => name === 'addSessionLog')?.variables).toMatchObject({
    input: {
      sessionId: 'smoke-session-1',
      kind: 'GAME_MASTER',
      text: `## Scenes\n\n- ${flowSceneName}\n- ${flowNextSceneName}`,
      secret: `## Live notes\n\n${flowLiveNote}`,
    },
  });
  expect(mutations.at(-2)?.variables).toMatchObject({ name: flowNpcName, category: 'PERSON' });
  expect(mutations.at(-1)?.variables).toMatchObject({ status: 'PUBLISHED' });
  expect(mutations.filter(({ name }) => name === 'changeSessionFight').at(-1)?.variables).toMatchObject({
    input: {
      encounterId: 'smoke-encounter-1',
      round: 2,
      fighters: [{ initiative: 30, damage: 4 }, { initiative: 30, damage: 0 }, { initiative: 5 }],
    },
  });
}

async function openPlanning(page: Page, area: string) {
  await page.getByRole('navigation', { name: 'Campaign modes' }).getByRole('link', { name: 'Plan' }).click();
  await page.getByRole('navigation', { name: 'Planning' }).getByRole('link', { name: area }).click();
  await expect(page.getByRole('heading', { level: 1, name: area })).toBeVisible();
}

async function openDashboard(page: Page) {
  await page.getByRole('navigation', { name: 'Areas' }).getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Welcome/ })).toBeVisible();
}
