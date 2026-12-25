import { expect, type Page } from '@playwright/test';

export type PaperSize = { width: number; height: number };

const margin = 7;
const pixelsPerMm = 96 / 25.4;
const millimetresPerPoint = 25.4 / 72;
const smallestFontSize = 6 * (96 / 72);

export const paperSizes: Record<'a4' | 'letter', PaperSize> = {
  a4: { width: 210, height: 297 },
  letter: { width: 215.9, height: 279.4 },
};

function pdfPageSizes(pdf: string): PaperSize[] {
  return pdf
    .split('endobj')
    .filter((object) => /\/Type\s*\/Page\b/.test(object))
    .map((object) => {
      const [, width, height] = /\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/.exec(object) ?? [];
      return { width: Number(width) * millimetresPerPoint, height: Number(height) * millimetresPerPoint };
    });
}

export async function expectPdfPages(page: Page, count: number, size: PaperSize) {
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  const pages = pdfPageSizes(pdf.toString('latin1'));

  expect(pages, 'pages of the PDF').toHaveLength(count);
  for (const printed of pages) {
    expect(Math.abs(printed.width - size.width), 'width of the PDF page in mm').toBeLessThan(0.5);
    expect(Math.abs(printed.height - size.height), 'height of the PDF page in mm').toBeLessThan(0.5);
  }
}

function textProblems(smallest: number): string[] {
  const tolerance = 1.5;
  const problems: string[] = [];
  const walker = document.createTreeWalker(document.querySelector('[data-print-paper]')!, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent!.trim();
    const element = node.parentElement!;
    if (text === '' || element.closest('svg')) {
      continue;
    }
    if (parseFloat(getComputedStyle(element).fontSize) < smallest - 0.01) {
      problems.push(`under 6 pt: ${text}`);
    }
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()];
    for (let box: Element | null = element; box && !box.matches('[data-print-paper]'); box = box.parentElement) {
      const isPage = box.matches('section[aria-label]:not([aria-labelledby])');
      if (!isPage && getComputedStyle(box).overflow === 'visible') {
        continue;
      }
      const area = box.getBoundingClientRect();
      const isCut = rects.some(
        ({ left, right, top, bottom }) =>
          left < area.left - tolerance ||
          right > area.right + tolerance ||
          top < area.top - tolerance ||
          bottom > area.bottom + tolerance,
      );
      if (isCut) {
        problems.push(`cut off: ${text}`);
        break;
      }
    }
  }
  return problems;
}

export async function expectReadableAndWhole(page: Page) {
  expect(await page.evaluate(textProblems, smallestFontSize), 'texts of the print').toEqual([]);
}

export async function expectBlocksReachTheEdges(page: Page, paper: PaperSize) {
  const pages = await page.evaluate(() =>
    [...document.querySelectorAll('[data-print-paper] section[aria-label]:not([aria-labelledby])')].map((sheet) => {
      const [body, footer] = [...sheet.children];
      const area = sheet.getBoundingClientRect();
      const blocks = [...body!.children].map((block) => block.getBoundingClientRect());
      return {
        width: area.width,
        height: area.height,
        gaps: [
          Math.min(...blocks.map(({ left }) => left)) - area.left,
          area.right - Math.max(...blocks.map(({ right }) => right)),
          Math.min(...blocks.map(({ top }) => top)) - area.top,
          (footer?.getBoundingClientRect().top ?? area.bottom) - Math.max(...blocks.map(({ bottom }) => bottom)),
        ],
      };
    }),
  );

  expect(pages.length).toBeGreaterThan(0);
  for (const { width, height, gaps } of pages) {
    expect(Math.abs(width / pixelsPerMm - (paper.width - 2 * margin)), 'width of the page').toBeLessThan(1);
    expect(Math.abs(height / pixelsPerMm - (paper.height - 2 * margin)), 'height of the page').toBeLessThan(1);
    expect(Math.max(...gaps.map(Math.abs)) / pixelsPerMm, `gaps at the edges: ${gaps.join(', ')}`).toBeLessThan(1);
  }
}

export type PrintedPart = { shown: string[]; hidden: number };

export type PrintedList = PrintedPart & { fontSize: string };

export async function printedLists(page: Page, block: string): Promise<PrintedList[]> {
  return page.getByRole('region', { name: block, exact: true }).evaluate((frame) =>
    [...frame.querySelectorAll('[data-fit="list"]')].map((list) => {
      const texts = [...list.children].map((item) => item.textContent!.trim());
      const note = texts.find((text) => / in the digital sheet$/.test(text));
      return {
        shown: texts.filter((text) => text !== note),
        hidden: note ? Number(/\d+/.exec(note)![0]) : 0,
        fontSize: getComputedStyle(list).fontSize,
      };
    }),
  );
}

export async function printedPart(page: Page, block: string): Promise<PrintedPart> {
  return page.getByRole('region', { name: block, exact: true }).evaluate((frame) => {
    const rows = [...frame.querySelectorAll('[data-fit] > li, [data-fit] tbody > tr')];
    const note = rows.find((row) => / in the digital sheet$| im digitalen Bogen$/.test(row.textContent!));
    return {
      shown: rows.filter((row) => row !== note && row.textContent!.trim() !== '').map((row) => row.textContent!.trim()),
      hidden: note ? Number(/\d+/.exec(note.textContent!)![0]) : 0,
    };
  });
}

export async function expectShortenedTextsFillTheirLine(page: Page, block: string) {
  const texts = await page.getByRole('region', { name: block, exact: true }).evaluate((frame) => {
    const list = frame.querySelector('[data-fit]')!;
    const isFull = / in the digital sheet$| im digitalen Bogen$/.test(list.lastElementChild!.textContent!);
    return [...list.querySelectorAll('li, li > div > div')]
      .filter((element) => element.childElementCount === 0 && element.textContent!.endsWith('…'))
      .map((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const lines = [...range.getClientRects()].map(({ width }) => width);
        const share = Math.max(...lines) / element.getBoundingClientRect().width;
        return { text: element.textContent!, share, lines: lines.length, isFull };
      });
  });

  expect(texts.length, `shortened texts of ${block}`).toBeGreaterThan(0);
  expect(
    texts.filter(({ share }) => share < 0.7).map(({ text, share }) => `${Math.round(share * 100)} %: ${text}`),
    `texts of ${block} that are cut although their line has room`,
  ).toEqual([]);
  expect(
    texts.filter(({ lines, isFull }) => isFull && lines > 1).map(({ text }) => text),
    `texts of ${block} on more than one line although entries are left out`,
  ).toEqual([]);
}

export async function expectRollsOnTheLineOfTheName(page: Page, block: string) {
  const rows = await page.getByRole('region', { name: block, exact: true }).evaluate((frame) =>
    [...frame.querySelectorAll('li > div > div:first-child')].map((head) => {
      const bottoms = [...head.querySelectorAll('strong')].map((text) => text.getBoundingClientRect().bottom);
      return { text: head.textContent!, offset: Math.max(...bottoms) - Math.min(...bottoms) };
    }),
  );

  expect(rows.length, `rows of ${block}`).toBeGreaterThan(0);
  expect(
    rows.filter(({ offset }) => offset > 0.5).map(({ text, offset }) => `${offset.toFixed(1)} px: ${text}`),
    `rows of ${block} with name and values on different lines`,
  ).toEqual([]);
}
