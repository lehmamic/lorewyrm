import { expect, type Page } from '@playwright/test';

import type { SmokeGraphQLSeed, SmokeRecordedMutation } from './smoke-graphql-store';

export const flowWorldName = 'Aerthos';
export const flowCampaignName = 'The Sunken Crown';

const flowRuleSystem = { id: 'smoke-rules', name: 'Smoke Rules' };

export const flowSeed: SmokeGraphQLSeed = {
  ruleSystems: [
    { id: 'dnd-2024', name: 'D&D 2024', status: 'ACTIVE', officialSettings: ['Eberron'] },
    { id: flowRuleSystem.id, name: flowRuleSystem.name, status: 'ACTIVE', officialSettings: [] },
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

export function expectFlowMutations(mutations: SmokeRecordedMutation[], unexpected: string[]) {
  expect(unexpected, 'unexpected GraphQL calls').toEqual([]);
  expect(mutations.map((mutation) => mutation.name)).toEqual(['createWorld', 'createCampaign']);

  const [createWorld, createCampaign] = mutations;
  expect(createWorld.variables).toMatchObject({ world: { kind: 'OWN', name: flowWorldName } });
  expect(createCampaign.variables).toMatchObject({
    input: { worldId: 'smoke-world-1', newWorld: null, name: flowCampaignName, ruleSystemId: flowRuleSystem.id },
  });
}

async function openDashboard(page: Page) {
  await page.getByRole('navigation', { name: 'Areas' }).getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Welcome/ })).toBeVisible();
}
