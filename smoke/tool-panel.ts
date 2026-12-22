import { expect, type Locator, type Page } from '@playwright/test';

export const detailsPanel = (page: Page): Locator => page.getByRole('complementary', { name: 'Tool: Details' });

export async function expectDetails(page: Page, name: string): Promise<Locator> {
  const panel = detailsPanel(page);
  await expect(panel.getByRole('heading', { level: 2, name })).toBeVisible();

  return panel;
}

export async function closeDetails(page: Page) {
  await expect(detailsPanel(page).locator('[data-side-tools]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(detailsPanel(page)).toBeHidden();
}
