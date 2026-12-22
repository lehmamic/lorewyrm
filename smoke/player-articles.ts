import { expect, type Page } from '@playwright/test';

import { expectNoSidewaysScroll, layoutWidths } from './layout';
import { smokeIds, smokeNames } from './smoke-graphql';

export async function expectPlayerArticles(page: Page, open: (route: string) => Promise<unknown>) {
  const route = `/campaigns/${smokeIds.campaign}/articles`;
  await open(route);

  await expect(page.getByRole('heading', { level: 1, name: 'Articles' })).toBeVisible();
  const modes = page.getByRole('navigation', { name: 'Campaign modes' });
  await expect(modes.getByRole('link', { name: 'Articles' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('treeitem', { name: smokeNames.plot })).toBeVisible();
  await page.getByRole('treeitem', { name: smokeNames.arrivalScene }).click();
  await expect(page.getByRole('heading', { level: 2, name: smokeNames.arrivalScene })).toBeVisible();
  for (const action of ['Edit', 'Publish', 'New article', 'New scene']) {
    await expect(page.getByRole('button', { name: action, exact: true })).toHaveCount(0);
  }

  for (const width of layoutWidths) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoSidewaysScroll(page, `${route} for a player at ${width} px`);
  }
}
