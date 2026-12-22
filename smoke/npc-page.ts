import { expect, type Page } from '@playwright/test';

import { smokeIds } from './smoke-graphql';

export async function expectNpcPage(page: Page, open: (route: string) => Promise<unknown>) {
  await open(`/campaigns/${smokeIds.campaign}/npcs/${smokeIds.campaignArticle}`);

  await expect(page.getByRole('heading', { name: 'Captain Vex' })).toBeVisible();
  const secrets = page.getByRole('region', { name: 'Behind the screen' });
  await expect(secrets.getByRole('link', { name: 'Harbour Guard' })).toBeVisible();
  await expect(secrets.getByText('She is a ghost.')).toBeVisible();
  const statblock = page.getByRole('region', { name: 'Stat block' });
  await expect(statblock.getByText('1/2 (100 XP; PB +2)')).toBeVisible();
  const appearances = secrets.getByRole('list', { name: 'Appears in' });
  await expect(appearances.getByRole('link')).toHaveText(['Arrival by night', /.+/]);

  const loot = secrets.getByRole('list', { name: 'Loot' });
  await expect(loot.getByRole('link', { name: 'Bandit' })).toBeVisible();
  await loot.getByRole('button', { name: 'Roll 2W6 gold: 2d6' }).click();
  await expect(loot.getByRole('status')).toHaveText(/\d+$/);

  await open(`/campaigns/${smokeIds.campaign}/articles/${smokeIds.sheetNpc}`);
  await expect(page).toHaveURL(new RegExp(`/npcs/${smokeIds.sheetNpc}$`));
  await expect(page.getByRole('heading', { name: 'Old Marrow' })).toBeVisible();
  await expect(secrets.getByRole('link', { name: 'Mira' })).toBeVisible();
  await expect(statblock.getByText('This character is not finished yet')).toBeVisible();
}

export async function expectNarrowNavigation(page: Page, open: (route: string) => Promise<unknown>) {
  const modes = page.getByRole('navigation', { name: 'Campaign modes' });
  const planning = page.getByRole('navigation', { name: 'Planning' });

  for (const [route, area] of [
    ['npcs', 'NPCs'],
    [`npcs/${smokeIds.campaignArticle}`, 'NPCs'],
    ['encounters', 'Encounters'],
  ]) {
    await open(`/campaigns/${smokeIds.campaign}/${route}`);
    await expect(page.getByRole('heading', { level: 1, name: area })).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: 'Areas' }).getByRole('link', { name: 'Campaigns' }),
    ).toBeInViewport({
      ratio: 0.99,
    });
    await expect(modes.getByRole('link', { name: 'Plan' })).toBeInViewport({ ratio: 0.99 });
    await expect(planning.getByRole('link', { name: area })).toBeInViewport({ ratio: 0.99 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
      `${route} scrolls sideways`,
    ).toBe(0);
  }

  await planning.getByRole('link', { name: 'NPCs' }).click();
  await page
    .getByRole('list', { name: 'NPCs' })
    .getByRole('link', { name: /Captain Vex/ })
    .click();
  await expect(page.getByRole('heading', { level: 2, name: 'Captain Vex' })).toBeVisible();
}

export async function expectNavigationBesideAgent(page: Page, open: (route: string) => Promise<unknown>) {
  const modes = page.getByRole('navigation', { name: 'Campaign modes' });
  const planning = page.getByRole('navigation', { name: 'Planning' });
  const panel = page.getByRole('complementary', { name: 'Agent' });
  const panelTop = async () => (await panel.boundingBox())?.y;
  const navigationBottom = async () => {
    const box = await planning.locator('..').boundingBox();

    return box ? box.y + box.height : undefined;
  };

  await open(`/campaigns/${smokeIds.campaign}/npcs/${smokeIds.campaignArticle}`);
  await expect(page.getByRole('heading', { level: 2, name: 'Captain Vex' })).toBeVisible();
  await expect(panel).toBeVisible();

  const list = await page.getByRole('list', { name: 'NPCs' }).boundingBox();
  const detail = await page.getByRole('heading', { level: 2, name: 'Captain Vex' }).boundingBox();
  expect(detail?.x ?? 0, 'the detail stands beside the list').toBeGreaterThan(
    (list?.x ?? Infinity) + (list?.width ?? 0),
  );

  for (const scrollTop of [0, 400]) {
    await page.evaluate((top) => window.scrollTo(0, top), scrollTop);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scrollTop);

    for (const link of [...(await modes.getByRole('link').all()), ...(await planning.getByRole('link').all())]) {
      await link.click({ trial: true, timeout: 3_000 });
    }
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollTop);
    expect(Math.abs(((await panelTop()) ?? 0) - ((await navigationBottom()) ?? Infinity))).toBeLessThan(1);
  }

  await open(`/campaigns/${smokeIds.campaign}/sessions`);
  await expect(planning).toBeHidden();
  const modesBox = await modes.boundingBox();
  expect((await panelTop()) ?? 0).toBeGreaterThanOrEqual((modesBox?.y ?? Infinity) + (modesBox?.height ?? 0));
  await modes.getByRole('link', { name: 'Members' }).click({ trial: true, timeout: 3_000 });
}
