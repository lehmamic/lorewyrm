import { expect, test } from '@playwright/test';

import { collectErrors } from './collect-errors';
import { mockPrintApi } from './print-api';
import { belongings, fullCharacter, fullPack, noteLines, sharingPack } from './print-character';
import {
  expectBlocksReachTheEdges,
  expectPdfPages,
  expectReadableAndWhole,
  expectRollsOnTheLineOfTheName,
  expectShortenedTextsFillTheirLine,
  paperSizes,
  printedLists,
  printedPart,
} from './print-checks';

const blockNames = {
  en: { actions: 'Actions', tools: 'Tools', belongings: 'Belongings', notes: 'Notes', attacks: 'Attacks' },
  de: { actions: 'Aktionen', tools: 'Werkzeug', belongings: 'Gepäck', notes: 'Notizen', attacks: 'Angriffe' },
};

const entriesOfTheCharacter = { actions: 17, tools: 7, belongings: 30, notes: 30, attacks: 7 };

for (const paper of ['a4', 'letter'] as const) {
  for (const language of ['en', 'de'] as const) {
    test(`a full character prints on the pages of the layout, on ${paper} in ${language}`, async ({ page }) => {
      const pack = fullPack();
      const collector = collectErrors(page);
      const unanswered = await mockPrintApi(page, pack, fullCharacter);
      await page.goto(`/characters/character-1/print?paper=${paper}&lang=${language}`);
      await expect(page.getByRole('button', { name: 'Print' })).toBeEnabled();
      await page.emulateMedia({ media: 'print' });

      await expectPdfPages(page, pack.sheet.print.pages.length, paperSizes[paper]);
      await expectBlocksReachTheEdges(page, paperSizes[paper]);
      await expectReadableAndWhole(page);
      await expectRollsOnTheLineOfTheName(page, blockNames[language].actions);
      await expectShortenedTextsFillTheirLine(page, blockNames[language].actions);
      await expectShortenedTextsFillTheirLine(page, blockNames[language].notes);

      for (const [part, total] of Object.entries(entriesOfTheCharacter)) {
        const name = blockNames[language][part as keyof typeof entriesOfTheCharacter];
        const { shown, hidden } = await printedPart(page, name);
        expect(shown.length + hidden, `shown and counted entries of ${name}`).toBe(total);
      }
      const carried = await printedPart(page, blockNames[language].belongings);
      expect(carried.shown).toEqual(belongings.slice(0, carried.shown.length));
      for (const [index, line] of (await printedPart(page, blockNames[language].notes)).shown.entries()) {
        expect(line === noteLines[index] || noteLines[index]!.startsWith(line.replace(/…$/, ''))).toBe(true);
        expect(line === noteLines[index] || line.endsWith('…'), line).toBe(true);
      }

      expect(unanswered, 'calls to the API without an answer').toEqual([]);
      collector.expectNone();
    });
  }
}

for (const paper of ['a4', 'letter'] as const) {
  test.describe(`lists and tables on ${paper}`, () => {
    test.beforeEach(async ({ page }) => {
      await mockPrintApi(page, sharingPack(), fullCharacter);
      await page.goto(`/characters/character-1/print?paper=${paper}`);
      await expect(page.getByRole('button', { name: 'Print' })).toBeEnabled();
      await page.emulateMedia({ media: 'print' });
    });

    test.afterEach(async ({ page }) => {
      await expectBlocksReachTheEdges(page, paperSizes[paper]);
      await expectReadableAndWhole(page);
    });

    const countsOf = (lists: { shown: string[]; hidden: number }[]) =>
      lists.map(({ shown, hidden }) => ({ shown: shown.length, hidden }));
    const whole = (count: number) => ({ shown: count, hidden: 0 });
    const { tools, belongings: carried, notes } = entriesOfTheCharacter;

    test('two lists with room stay whole when their block gives space away', async ({ page }) => {
      const [first, second] = await printedLists(page, 'roomy-lists');

      expect(countsOf([first!, second!])).toEqual([whole(tools), whole(carried)]);
      expect(second!.fontSize).toBe(first!.fontSize);
    });

    test('a short list stays whole next to a long one', async ({ page }) => {
      const [roomy] = await printedLists(page, 'roomy-lists');
      const [short, long] = await printedLists(page, 'short-and-long');

      expect(countsOf([short!])).toEqual([whole(tools)]);
      expect(short!.fontSize).toBe(roomy!.fontSize);
      expect(long!.shown.length + long!.hidden).toBe(notes);
      expect(long!.hidden).toBeGreaterThan(0);
    });

    for (const [giver, taker] of [
      ['roomy-table', 'below-table'],
      ['absent-text', 'below-absent-text'],
      ['fields-and-absent-text', 'below-fields'],
    ] as const) {
      test(`the empty space of ${giver} goes to the list below`, async ({ page }) => {
        const [roomy] = await printedLists(page, 'roomy-lists');
        const [list] = await printedLists(page, taker);

        expect(countsOf([list!])).toEqual([whole(carried)]);
        expect(list!.fontSize).toBe(roomy!.fontSize);
        await expect(page.getByRole('heading', { name: giver, exact: true })).toBeVisible();
      });
    }
  });
}
