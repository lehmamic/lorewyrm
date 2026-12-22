import { expect, type Page } from '@playwright/test';

import { expectNoSidewaysScroll, layoutWidths } from './layout';

const banner = (page: Page) => page.getByRole('region', { name: 'Lorewyrm Studio for Mac' });
const menuItem = (page: Page) => page.getByRole('menuitem', { name: 'Download Studio for Mac' });

export async function pretendToBeOn(page: Page, device: { platform: string; maxTouchPoints: number }) {
  await page.addInitScript(({ platform, maxTouchPoints }) => {
    Object.defineProperty(navigator, 'platform', { get: () => platform });
    Object.defineProperty(navigator, 'maxTouchPoints', { get: () => maxTouchPoints });
  }, device);
}

async function openProfileMenu(page: Page) {
  await page.getByRole('button', { name: 'Profile and settings' }).click();
  await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeVisible();
}

export async function expectStudioDownload(page: Page, open: () => Promise<unknown>) {
  await open();
  await expect(banner(page).getByRole('link', { name: 'Download for Mac' })).toHaveAttribute(
    'href',
    /\/releases\/latest\/download\/Lorewyrm-Studio-mac\.dmg$/,
  );
  for (const width of layoutWidths) {
    await page.setViewportSize({ width, height: 900 });
    await expect(banner(page)).toBeVisible();
    await expectNoSidewaysScroll(page, `The Studio banner at ${width} px`);
  }

  await banner(page).getByRole('button', { name: 'Close' }).click();
  await expect(banner(page)).toHaveCount(0);

  const preferences = page.waitForResponse(
    (response) => response.request().postData()?.includes('syncUserPreferencesQuery') ?? false,
  );
  await open();
  await preferences;
  await openProfileMenu(page);
  await menuItem(page).hover();
  await expect(menuItem(page)).toHaveCSS('text-decoration-line', 'none');
  await expect(banner(page)).toHaveCount(0);
}

export async function expectNoStudioDownload(page: Page) {
  await openProfileMenu(page);
  await expect(menuItem(page)).toHaveCount(0);
  await expect(banner(page)).toHaveCount(0);
}
