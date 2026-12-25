import { describe, expect, it } from 'vitest';

import { charactersPerLine, longestText, printDensities, shortenText } from './print-density';

const styles = import.meta.glob<string>(['./*.styled.tsx', '../print-section-heading.styled.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

const smallestOrLarger = /var\(--print-font-size-(min|xs|sm|md)\)|var\(--font-size-xl\)/;

describe('The smallest printed text', () => {
  it('is the floor of every font size of the sheet, so that no density goes under 6 pt', () => {
    const unfloored = Object.entries(styles).flatMap(([file, source]) =>
      [...source.matchAll(/(?<![-\w])(?:--)?font-size(?:-base)?:\s*([^;]+);/g)]
        .filter(([, value]) => !smallestOrLarger.test(value!))
        .map(([declaration]) => `${file}: ${declaration} -> use max(var(--print-font-size-min), ...)`),
    );

    expect(Object.keys(styles).length).toBeGreaterThan(5);
    expect(unfloored).toEqual([]);
  });
});

describe('The densities of the print', () => {
  it('only get smaller, and shorten texts after that', () => {
    const rank = ({ spacing, text, lines }: (typeof printDensities)[number]) =>
      [spacing, text, lines ?? Number.POSITIVE_INFINITY] as const;
    printDensities.slice(1).forEach((density, index) => {
      const before = rank(printDensities[index]!);
      rank(density).forEach((value, part) => expect(value).toBeLessThanOrEqual(before[part]!));
    });
    expect(printDensities[0]).toEqual({ spacing: 1, text: 1, lines: null });
  });

  it('end at one line of the column', () => {
    const scale = { text: 0.33, x: 0.35, y: 0.4 };
    const last = printDensities.at(-1)!;

    for (const width of [560, 270, 90]) {
      expect(longestText(last, { width, scale })).toBe(charactersPerLine({ width, scale }, last.text));
    }
    expect(longestText(printDensities[0], { width: 560, scale })).toBeNull();
  });
});

describe('The characters of a line', () => {
  const scale = { text: 0.33, x: 0.35, y: 0.4 };

  it('follow the width of the block, without margins, at 6 pt', () => {
    expect(charactersPerLine({ width: 560, scale }, 0.84)).toBe(181);
    expect(charactersPerLine({ width: 270, scale }, 0.84)).toBe(85);
    expect(charactersPerLine({ width: 90, scale }, 0.84)).toBe(26);
  });

  it('are shared by the columns and their gaps', () => {
    const whole = charactersPerLine({ width: 560, scale }, 0.84);
    expect(charactersPerLine({ width: 560, columns: 2, scale }, 0.84)).toBeLessThan(whole / 2);
  });

  it('do not grow when the text is already at its smallest size', () => {
    expect(charactersPerLine({ width: 560, scale }, 0.5)).toBe(charactersPerLine({ width: 560, scale }, 0.84));
    expect(charactersPerLine({ width: 560, scale }, 1)).toBeLessThan(charactersPerLine({ width: 560, scale }, 0.84));
  });

  it('are at least one in a block without room', () => {
    expect(charactersPerLine({ width: 5, scale }, 0.84)).toBe(1);
  });
});

describe('A shortened text', () => {
  it.each([
    ['A short text', 40, 'A short text'],
    ['Exactly this', 12, 'Exactly this'],
    ['The watch rings the bell at dusk', 18, 'The watch rings…'],
    ['The watch rings the bell at dusk', 15, 'The watch rings…'],
    ['Smoke, fire, and water', 13, 'Smoke, fire…'],
    ['Donaudampfschifffahrtsgesellschaft', 10, 'Donaudampf…'],
    ['Anything', 0, '…'],
  ])('of %j up to %i characters is %j', (text, longest, shortened) => {
    expect(shortenText(text, longest)).toBe(shortened);
  });
});
