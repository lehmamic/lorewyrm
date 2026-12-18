import { expect, type Page } from '@playwright/test';

import { smokeIds } from './smoke-graphql';

export async function expectEntryLinks(page: Page, open: (route: string) => Promise<unknown>) {
  await open(`/campaigns/${smokeIds.campaign}/articles/${smokeIds.campaignArticle}`);

  const links = page.locator('a[data-quiet]');
  await expect(links).toHaveText(['Mira', 'Port Lantern', 'Harbour Guard', 'Bandit']);

  const town = links.filter({ hasText: 'Port Lantern' });
  await town.hover();
  await expect(page.getByText('A harbour town in the fog.')).toBeVisible();
  await town.click();

  const panel = page.getByRole('dialog', { name: 'Port Lantern' });
  await expect(panel.getByRole('heading', { name: 'Harbour' })).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Open' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();

  for (const [link, text] of [
    ['Mira', 'Your character'],
    ['Harbour Guard', 'Knows the captain.'],
    ['Bandit', 'Source: SRD 5.2, page 344'],
  ] as const) {
    await links.filter({ hasText: link }).focus();
    await page.keyboard.press('Enter');
    const entry = page.getByRole('dialog', { name: link });
    await expect(entry.getByText(text)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(entry).toBeHidden();
  }
}
