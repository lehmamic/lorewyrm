import { expect, type Page } from '@playwright/test';

async function chooseLanguage(page: Page, current: string, name: string) {
  await page.getByRole('menuitem', { name: current }).click();
  const item = page.getByRole('menuitemradio', { name });
  await expect(item).toBeVisible();
  const { x, y, width, height } = (await item.boundingBox())!;
  // The submenu closes when the pointer jumps to it instead of moving towards it.
  await page.mouse.move(x + width / 2, y + height / 2, { steps: 12 });
  await item.click();
}

export async function switchThemeAndLanguage(page: Page) {
  const html = page.locator('html');
  await page.getByRole('button', { name: 'Profile and settings' }).click();

  for (const [name, theme] of [
    ['Light', 'light'],
    ['Dark', 'dark'],
  ] as const) {
    await page.getByRole('menuitemradio', { name }).click();
    await expect(html).toHaveAttribute('data-theme', theme);
    await expect(page.getByRole('menuitemradio', { name })).toHaveAttribute('aria-checked', 'true');
  }
  await page.getByRole('menuitemradio', { name: 'System' }).click();

  await chooseLanguage(page, 'Language: English', 'Deutsch');
  await expect(html).toHaveAttribute('lang', 'de');

  await page.getByRole('button', { name: 'Profil und Einstellungen' }).click();
  await chooseLanguage(page, 'Sprache: Deutsch', 'English');
  await expect(page.getByRole('button', { name: 'Profile and settings' })).toBeVisible();
}
