import { expect, type Page } from '@playwright/test';

import { smokeIds } from './smoke-graphql';

type OpenRoute = (route: string) => Promise<unknown>;

const campaignRoute = `/campaigns/${smokeIds.campaign}`;

export async function stubPrintDialog(page: Page) {
  await page.evaluate(() => {
    const counted = window as Window & { printCalls?: number };
    counted.printCalls = 0;
    window.print = () => {
      counted.printCalls = (counted.printCalls ?? 0) + 1;
    };
  });
}

async function cutOffContent(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const tolerance = 1.5;
    return [...document.querySelectorAll<HTMLElement>('[data-print-paper] section, [data-print-paper] article')]
      .filter((container) => container.querySelector('section') === null)
      .flatMap((container) => {
        const area = container.getBoundingClientRect();
        return [...container.querySelectorAll<HTMLElement>('*')]
          .filter((element) => !element.closest('svg') && element.textContent?.trim() && element.offsetParent)
          .filter((element) => {
            const { bottom, right } = element.getBoundingClientRect();
            const { overflowY } = getComputedStyle(element);
            const isClipped =
              overflowY === 'hidden' &&
              element.scrollHeight > element.clientHeight + tolerance + 1 &&
              element.clientHeight > 0;
            return bottom > area.bottom + tolerance || right > area.right + tolerance || isClipped;
          })
          .map((element) => `${container.innerText.slice(0, 24)}: ${element.innerText.slice(0, 40)}`);
      });
  });
}

async function expectPrintable(page: Page, content: string) {
  await expect(page.getByRole('button', { name: 'Print', exact: true })).toBeEnabled();
  await expect(page.locator('[data-print-paper]')).toContainText(content);
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('button', { name: 'Print', exact: true })).toBeHidden();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(255, 255, 255)');
  expect(await cutOffContent(page), 'content that is cut off').toEqual([]);
  await page.emulateMedia({ media: null });
}

export async function expectPrintIn(page: Page, english: string, german: string) {
  await expectPrintable(page, english);
  await page.getByRole('radio', { name: 'Deutsch' }).click();
  await expectPrintable(page, german);
  await page.getByRole('radio', { name: 'English' }).click();
  await expectPrintable(page, english);
}

export async function expectCardPrints(page: Page, open: OpenRoute) {
  await open(`${campaignRoute}/compendium/print?id=${encodeURIComponent(smokeIds.entry)}`);
  await expectPrintIn(page, 'Save +1', 'RW +1');
  await stubPrintDialog(page);
  await page.getByRole('button', { name: 'Print', exact: true }).click();
  expect(await page.evaluate(() => (window as Window & { printCalls?: number }).printCalls)).toBe(1);

  await open(`${campaignRoute}/statblocks/${smokeIds.statblock}/print`);
  await expectPrintIn(page, 'Actions', 'Aktionen');
}

async function openPrintItem(page: Page, item: string) {
  await page.getByRole('button', { name: /^Actions for/ }).click();
  await page.getByRole('menuitem', { name: item }).click();
}

export async function expectCharacterPrints(page: Page, inspectSheet: () => Promise<void> = async () => {}) {
  await openPrintItem(page, 'Print character sheet');
  await expectPrintable(page, 'Saving throw');
  await expect(page.locator('[data-print-paper]')).toContainText('System Reference Document 5.2.1');
  await inspectSheet();
  await page.getByRole('radio', { name: 'Deutsch' }).click();
  await expectPrintable(page, 'Rettungswurf');
  await expect(page.locator('[data-print-paper]')).toContainText('Bewegungsrate9 Meter');
  await inspectSheet();
  await page.getByRole('link', { name: 'Back' }).click();

  await openPrintItem(page, 'Print spell cards');
  await expectPrintIn(page, 'Bless', 'Segnen');
  await page.getByRole('link', { name: 'Back' }).click();
}

function pdfPageCount(pdf: Buffer): number {
  return pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length ?? 0;
}

export async function expectTwoPages(page: Page) {
  for (const format of ['A4', 'Letter'] as const) {
    expect(pdfPageCount(await page.pdf({ format, printBackground: true })), `pages on ${format}`).toBe(2);
  }
}
