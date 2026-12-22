import { expect, type Page } from '@playwright/test';

import { smokeIds } from './smoke-graphql';
import { closeDetails, expectDetails } from './tool-panel';

export async function expectEntryLinks(page: Page, open: (route: string) => Promise<unknown>) {
  await open(`/campaigns/${smokeIds.campaign}/npcs/${smokeIds.campaignArticle}`);

  const links = page.locator('a[data-quiet]');
  await expect(links).toHaveText(['Mira', 'Port Lantern', 'Harbour Guard', 'Bandit']);

  const town = links.filter({ hasText: 'Port Lantern' });
  await town.hover();
  await expect(page.getByText('A harbour town in the fog.')).toBeVisible();
  await town.click();

  const panel = await expectDetails(page, 'Port Lantern');
  await expect(panel.getByRole('heading', { name: 'Harbour' })).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Open' })).toBeVisible();
  await closeDetails(page);

  for (const [link, text] of [
    ['Mira', 'Your character'],
    ['Harbour Guard', 'Knows the captain.'],
    ['Bandit', 'Source: SRD 5.2, page 344'],
  ] as const) {
    await links.filter({ hasText: link }).focus();
    await page.keyboard.press('Enter');
    const entry = await expectDetails(page, link);
    await expect(entry.getByText(text)).toBeVisible();
    await closeDetails(page);
  }
}
