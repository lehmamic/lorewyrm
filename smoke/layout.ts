import { expect, type Page } from '@playwright/test';

import { smokeIds } from './smoke-graphql';

type OpenRoute = (route: string) => Promise<unknown>;

const phoneWidth = 375;
const wrappingWidth = 640;
const toolRailWidth = 48;
export const layoutWidths = [phoneWidth, wrappingWidth, wrappingWidth + toolRailWidth, 1024, 1440, 1920];

export async function expectNoSidewaysScroll(page: Page, place: string) {
  await expect(page.getByRole('main').getByRole('status', { name: 'Loading', exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Not found' }), `${place} shows its content`).toHaveCount(0);

  const tooWide = () =>
    page.evaluate(() => {
      const root = document.documentElement;
      const main = document.querySelector('main')!;
      const { right } = main.getBoundingClientRect();
      const hidden = Math.max(root.scrollWidth - root.clientWidth, main.scrollWidth - main.clientWidth);
      const culprit = [...main.querySelectorAll('*')].find(
        (element) => element.getBoundingClientRect().right > right + 1,
      );

      return hidden > 0 ? `${hidden} px, ${culprit?.outerHTML.slice(0, 160) ?? 'outside of main'}` : '';
    });

  await expect.poll(tooWide, { message: `${place} scrolls sideways` }).toBe('');
}

export async function expectEntryTypesReachable(page: Page, open: OpenRoute) {
  await open('/compendium');
  const list = page.getByRole('tablist', { name: 'Entry types' });
  const tabs = list.getByRole('tab');
  await expect(tabs).toHaveCount(15);

  const mainWidth = await page.getByRole('main').evaluate((element) => element.clientWidth);
  if (mainWidth >= wrappingWidth) {
    expect(await list.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
  } else {
    await expect(list).toHaveAttribute('data-more-end', '');
  }

  for (const tab of await tabs.all()) {
    await tab.scrollIntoViewIfNeeded();
    await expect(tab).toBeInViewport({ ratio: 0.95 });
  }

  await tabs.last().click();
  await expect(tabs.last()).toHaveAttribute('aria-selected', 'true');
  await expect(tabs.last()).toBeInViewport({ ratio: 0.95 });
}

export async function expectFullWidthTable(page: Page, open: OpenRoute) {
  await open('/compendium');
  const table = page.getByRole('main').getByRole('table');
  await expect(table).toBeVisible();

  const mainWidth = (await page.getByRole('main').boundingBox())?.width ?? Infinity;
  expect((await table.boundingBox())?.width ?? 0).toBeGreaterThan(mainWidth - 100);
}

export async function expectBookColumns(page: Page, open: OpenRoute) {
  await open(`/compendium/books/${encodeURIComponent(smokeIds.book)}/basics/legal`);
  const paragraph = page.getByText(/^A long paragraph/).first();
  await expect(paragraph).toBeVisible();

  const longestLine = await paragraph.evaluate((element) => {
    const text = element.firstChild!;
    const lengths = new Map<number, number>();
    for (let index = 0; index < (text.textContent?.length ?? 0); index++) {
      const range = document.createRange();
      range.setStart(text, index);
      range.setEnd(text, index + 1);
      const top = Math.round(range.getBoundingClientRect().top);
      lengths.set(top, (lengths.get(top) ?? 0) + 1);
    }
    return Math.max(...lengths.values());
  });
  expect(longestLine).toBeGreaterThan(50);
  expect(longestLine).toBeLessThanOrEqual(85);

  const contents = page.getByRole('navigation', { name: 'On this page' });
  await contents.getByRole('button', { name: 'Trademarks' }).click();
  await expect(page.getByRole('heading', { name: 'Trademarks' })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Trademarks' })).toBeInViewport();
}
