import { expect, type Page } from '@playwright/test';

import { expectNoSidewaysScroll } from './layout';
import { smokeIds, smokeNames } from './smoke-graphql';
import { detailsPanel, expectDetails } from './tool-panel';

type OpenRoute = (route: string) => Promise<unknown>;
type Resize = (width: number, height: number) => Promise<unknown>;

const campaign = `/campaigns/${smokeIds.campaign}`;
const npc = `${campaign}/npcs/${smokeIds.campaignArticle}`;
const entry = encodeURIComponent(smokeIds.entry);
export const sideToolRoutes = [
  `${npc}?tool=details&entry=compendium%3A${entry}`,
  `${campaign}?tool=details&entry=article%3A${smokeIds.wikiArticle}`,
  `${npc}?tool=details&entry=character%3A${smokeIds.character}`,
  `${npc}?tool=details&entry=statblock%3A${smokeIds.statblock}`,
  `${campaign}/plan?tool=compendium`,
  `/worlds/${smokeIds.world}?tool=compendium&entry=${entry}`,
];

const compendiumPanel = (page: Page) => page.getByRole('complementary', { name: 'Tool: Compendium' });
const railButton = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name });
const widthOf = async (page: Page, role: 'main' | 'complementary') =>
  (await (role === 'main' ? page.getByRole('main') : compendiumPanel(page)).boundingBox())?.width ?? 0;

export async function expectDockedTools(page: Page, open: OpenRoute) {
  await open(npc);
  await expect(railButton(page, 'Compendium')).toBeVisible();
  const fullWidth = await widthOf(page, 'main');

  await railButton(page, 'Compendium').click();
  const panel = compendiumPanel(page);
  const search = panel.getByRole('searchbox', { name: 'Search the compendium' });
  await expect(search).toBeVisible();
  const panelWidth = await widthOf(page, 'complementary');
  expect(await widthOf(page, 'main')).toBeLessThanOrEqual(fullWidth - panelWidth + 1);

  await search.fill('ban');
  await panel.getByRole('button', { name: smokeNames.compendiumEntry }).click();
  await expect(panel.getByRole('heading', { level: 2, name: smokeNames.compendiumEntry })).toBeVisible();
  await expect(page).toHaveURL(/tool=compendium&entry=/);
  await panel.getByRole('button', { name: 'Back' }).click();
  await expect(search).toHaveValue('ban');

  await page.locator('a[data-quiet]', { hasText: 'Port Lantern' }).click();
  await expectDetails(page, 'Port Lantern');
  await railButton(page, 'Compendium').click();
  await expect(search).toHaveValue('ban');

  const handle = panel.getByRole('separator', { name: 'Width of the tool panel' });
  await handle.focus();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => widthOf(page, 'complementary')).toBeGreaterThan(panelWidth);
  const widened = await widthOf(page, 'complementary');
  await page.getByRole('navigation', { name: 'Planning' }).getByRole('link', { name: 'Encounters' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Encounters' })).toBeVisible();
  await expect(panel).toBeVisible();
  await page.reload();
  await expect(panel).toBeVisible();
  expect(await widthOf(page, 'complementary')).toBe(widened);

  await railButton(page, 'Compendium').click();
  await expect(panel).toBeHidden();
}

export async function expectToolsOnSmallScreens(page: Page, open: OpenRoute, resize: Resize) {
  await resize(800, 900);
  await open(npc);
  const mainWidth = await widthOf(page, 'main');
  await page.locator('a[data-quiet]', { hasText: 'Port Lantern' }).click();
  const panel = await expectDetails(page, 'Port Lantern');
  expect(await widthOf(page, 'main')).toBe(mainWidth);
  await expectNoSidewaysScroll(page, 'the page below the overlay');
  await panel.getByRole('button', { name: 'Close' }).click();
  await expect(detailsPanel(page)).toBeHidden();

  await resize(375, 800);
  await page.getByRole('button', { name: 'Tools', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Details' });
  await expect(sheet.getByRole('heading', { name: 'Port Lantern' })).toBeVisible();
  await expect.poll(async () => Math.round((await sheet.boundingBox())?.width ?? 0)).toBe(375);
  await sheet.getByRole('button', { name: 'Compendium' }).click();
  await expect(
    page.getByRole('dialog', { name: 'Compendium' }).getByRole('searchbox', { name: 'Search the compendium' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

export async function expectToolsBesideAgent(page: Page, open: OpenRoute) {
  const agent = page.getByRole('complementary', { name: 'Agent' });
  await open(npc);
  await page.locator('a[data-quiet]', { hasText: 'Port Lantern' }).click();
  const panel = await expectDetails(page, 'Port Lantern');
  await expect(agent).toBeVisible();

  const [toolBox, agentBox] = [await panel.boundingBox(), await agent.boundingBox()];
  expect((toolBox?.x ?? 0) + (toolBox?.width ?? 0)).toBeLessThanOrEqual((agentBox?.x ?? 0) + 1);
  expect(toolBox?.x ?? -1).toBeGreaterThanOrEqual(0);
  await expectNoSidewaysScroll(page, 'the page beside the agent and the tool panel');

  await panel.getByRole('button', { name: 'Close' }).click();
  await expect(detailsPanel(page)).toBeHidden();
}
