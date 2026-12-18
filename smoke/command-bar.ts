import { expect, type Page } from '@playwright/test';

import { smokeNames } from './smoke-graphql';

export async function findThroughCommandBar(page: Page) {
  const bar = page.getByRole('dialog', { name: 'Command bar' });

  await expect(page.getByRole('button', { name: 'Search and commands' })).toBeVisible();
  await page.keyboard.press('ControlOrMeta+P');
  await expect(bar).toBeVisible();
  await page.keyboard.type('port lan');
  await expect(bar.getByRole('option', { name: new RegExp(smokeNames.wikiArticle) })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.keyboard.press('Enter');
  await expect(bar).toBeHidden();
  await expect(page.getByRole('heading', { name: smokeNames.wikiArticle })).toBeVisible();

  await page.keyboard.press('ControlOrMeta+P');
  await expect(bar).toBeVisible();
  await page.keyboard.type('#band');
  await expect(bar.getByRole('option', { name: new RegExp(`^${smokeNames.compendiumEntry}`) })).toBeVisible();
  await page.keyboard.press('Enter');
  const entry = page.getByRole('dialog', { name: smokeNames.compendiumEntry });
  await expect(entry).toBeVisible();
  await expect(entry).toContainText('SRD 5.2');
  await page.keyboard.press('Escape');
  await expect(entry).toBeHidden();

  await page.keyboard.press('ControlOrMeta+Shift+P');
  await expect(bar.getByRole('combobox')).toHaveValue('>');
  await page.keyboard.press('Escape');
  await expect(bar).toBeHidden();
}
