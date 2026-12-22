import { expect, type Page } from '@playwright/test';

import { smokeIds } from './smoke-graphql';

type RefreshOptions = {
  open: (route: string) => Promise<unknown>;
  countQueries: () => Promise<number> | number;
};

const draft = 'Not saved yet';
const notice = 'Offline – data may be outdated';

const scrollTop = (page: Page) => page.evaluate(() => Math.round(document.scrollingElement?.scrollTop ?? 0));

export async function expectRefresh(page: Page, { open, countQueries }: RefreshOptions) {
  await open(`/worlds/${smokeIds.world}/settings`);
  const name = page.getByRole('textbox', { name: /^Name/ });
  await name.fill(draft);
  await page.evaluate(() => {
    (globalThis as { smokeMarker?: boolean }).smokeMarker = true;
    window.scrollTo(0, 200);
  });
  const scrolled = await scrollTop(page);
  expect(scrolled, 'the page can scroll').toBeGreaterThan(0);

  const refresh = page.getByRole('button', { name: 'Refresh', exact: true });
  for (const trigger of [() => page.keyboard.press('ControlOrMeta+R'), () => refresh.click()]) {
    const before = await countQueries();
    await trigger();
    await expect.poll(countQueries).toBeGreaterThan(before);
    await expect(refresh).not.toHaveAttribute('aria-busy');

    expect(await page.evaluate(() => (globalThis as { smokeMarker?: boolean }).smokeMarker), 'not reloaded').toBe(true);
    await expect(name).toHaveValue(draft);
    expect(await scrollTop(page)).toBe(scrolled);
  }
}

export async function expectOfflineNotice(
  page: Page,
  {
    countQueries,
    setOffline,
  }: Pick<RefreshOptions, 'countQueries'> & { setOffline: (isOffline: boolean) => Promise<unknown> },
) {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await setOffline(true);
  await expect(page.getByText(notice)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Refresh', exact: true })).toBeDisabled();
  const before = await countQueries();

  await setOffline(false);

  await expect(page.getByText(notice)).toBeHidden();
  await expect.poll(countQueries).toBeGreaterThan(before);
}
