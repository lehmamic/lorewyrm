import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { expect, type Page } from '@playwright/test';

export const fakeUpdateVersion = '9.9.0';

export async function switchOffAutomaticUpdates(userDataDir: string) {
  await writeFile(join(userDataDir, 'updates.json'), JSON.stringify({ isAutomatic: false, channel: 'stable' }));
}

const noticeOf = (page: Page) => page.getByRole('button', { name: 'Update', exact: true });

export async function downloadUpdate(page: Page) {
  await expect(page.getByRole('switch', { name: 'Automatic updates' })).not.toBeChecked();
  await expect(page.getByRole('combobox', { name: 'Channel' })).toHaveText('Stable versions');
  await expect(noticeOf(page)).toBeHidden();

  await page.getByRole('button', { name: 'Check for updates' }).click();
  await expect(page.getByText(`Version ${fakeUpdateVersion} is available.`)).toBeVisible();
  await expect(page.getByText(/Last check: /)).toBeVisible();
  await page.getByRole('button', { name: 'Download', exact: true }).click();

  await expect(page.getByRole('button', { name: 'Restart and update' })).toBeVisible();
  await expect(noticeOf(page)).toBeVisible();
}

export async function expectRestartRefusedByAgent(page: Page) {
  await noticeOf(page).click();
  const notice = page.getByRole('dialog', { name: `Version ${fakeUpdateVersion} is ready` });
  await notice.getByRole('button', { name: 'Restart and update' }).click();
  await expect(notice.getByRole('alert')).toContainText('An agent is still working.');
  await page.keyboard.press('Escape');
  await expect(notice).toBeHidden();
}
