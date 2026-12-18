import { expect, type Page } from '@playwright/test';

import { smokeIds } from './smoke-graphql';

export async function expectNpcPage(page: Page, open: (route: string) => Promise<unknown>) {
  await open(`/campaigns/${smokeIds.campaign}/articles/${smokeIds.campaignArticle}`);

  await expect(page.getByRole('heading', { name: 'Captain Vex' })).toBeVisible();
  const secrets = page.getByRole('region', { name: 'Behind the screen' });
  await expect(secrets.getByRole('link', { name: 'Harbour Guard' })).toBeVisible();
  await expect(secrets.getByText('1/2 (100 XP; PB +2)')).toBeVisible();

  const loot = secrets.getByRole('list', { name: 'Loot' });
  await expect(loot.getByRole('link', { name: 'Bandit' })).toBeVisible();
  await loot.getByRole('button', { name: 'Roll 2W6 gold: 2d6' }).click();
  await expect(loot.getByRole('status')).toHaveText(/\d+$/);

  await open(`/campaigns/${smokeIds.campaign}/articles/${smokeIds.sheetNpc}`);
  await expect(page.getByRole('heading', { name: 'Old Marrow' })).toBeVisible();
  await expect(secrets.getByRole('link', { name: 'Mira' })).toBeVisible();
  await expect(secrets.getByText('This character is not finished yet')).toBeVisible();
}
