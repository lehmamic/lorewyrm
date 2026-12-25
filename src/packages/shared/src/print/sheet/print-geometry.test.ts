import { describe, expect, it } from 'vitest';

import { PaperFormat, printAreas } from '@lorewyrm/design-system';

import { boundsOf, type Frame, placeFrames, scalesOf, shareHeight } from './print-geometry';

const frame = (x: number, y: number, width: number, height: number): Frame => ({ x, y, width, height });

const frames = (blocks: Record<string, Frame>) => new Map(Object.entries(blocks));

const column = frames({
  head: frame(20, 20, 560, 60),
  list: frame(20, 90, 560, 100),
  target: frame(20, 200, 560, 100),
  foot: frame(20, 310, 560, 100),
});

function expectNoOverlap(placed: Map<string, Frame>, page: Frame) {
  const all = [...placed.values()];
  expect(boundsOf(all)).toEqual(page);
  all.forEach((a, index) =>
    all.slice(index + 1).forEach((b) => {
      const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
      expect(apart, `${JSON.stringify(a)} ${JSON.stringify(b)}`).toBe(true);
    }),
  );
}

describe('The scales of the printed pages', () => {
  it.each(Object.values(PaperFormat))('stretch the box around the blocks to every edge of %s', (format) => {
    const area = printAreas[format];
    const pages = [[frame(20, 20, 560, 700)], [frame(10, 10, 270, 400), frame(310, 500, 270, 300)]] as const;

    const scales = scalesOf(pages, [area, area]);

    pages.forEach((page, index) => {
      const bounds = boundsOf(page);
      expect(bounds.width * scales[index]!.x).toBeCloseTo(area.width);
      expect(bounds.height * scales[index]!.y).toBeCloseTo(area.height);
    });
    expect(scales[0]!.text).toBe(scales[1]!.text);
    expect(scales[0]!.text).toBe(Math.min(...scales.flatMap(({ x, y }) => [x, y])));
  });
});

describe('The place of the printed blocks', () => {
  const page = boundsOf([...column.values()]);

  it('does not change when nothing needs more', () => {
    expect(placeFrames(column, new Map([['list', 40]]))).toEqual(column);
    expect(placeFrames(column, new Map())).toEqual(column);
  });

  it('takes the empty space of the block below first', () => {
    const placed = placeFrames(
      column,
      new Map([
        ['list', 140],
        ['target', 30],
      ]),
    );

    expect(placed.get('list')).toEqual(frame(20, 90, 560, 140));
    expect(placed.get('target')).toEqual(frame(20, 240, 560, 60));
    expect(placed.get('foot')).toEqual(column.get('foot'));
    expectNoOverlap(placed, page);
  });

  it('takes the empty space of the block above', () => {
    const placed = placeFrames(
      column,
      new Map([
        ['list', 30],
        ['target', 150],
      ]),
    );

    expect(placed.get('list')).toEqual(frame(20, 90, 560, 50));
    expect(placed.get('target')).toEqual(frame(20, 150, 560, 150));
    expectNoOverlap(placed, page);
  });

  it('keeps the height of fixed blocks and moves them when the space is further away', () => {
    const placed = placeFrames(
      column,
      new Map([
        ['list', 180],
        ['foot', 20],
      ]),
    );

    expect(placed.get('head')!.height).toBe(60);
    expect(placed.get('target')).toEqual(frame(20, 280, 560, 100));
    expect(placed.get('list')!.height).toBe(180);
    expect(placed.get('foot')).toEqual(frame(20, 390, 560, 20));
    expectNoOverlap(placed, page);
  });

  it('gives what is free to the first of two blocks that compete', () => {
    const placed = placeFrames(
      column,
      new Map([
        ['list', 150],
        ['target', 150],
        ['foot', 40],
      ]),
    );

    expect(placed.get('list')!.height).toBe(150);
    expect(placed.get('target')!.height).toBe(110);
    expect(placed.get('foot')!.height).toBe(40);
    expectNoOverlap(placed, page);
  });

  it('leaves columns beside each other as they are', () => {
    const columns = frames({
      left: frame(0, 0, 100, 100),
      below: frame(0, 110, 100, 100),
      right: frame(110, 0, 100, 210),
    });

    const placed = placeFrames(
      columns,
      new Map([
        ['left', 150],
        ['below', 20],
        ['right', 500],
      ]),
    );

    expect(placed.get('left')).toEqual(frame(0, 0, 100, 150));
    expect(placed.get('below')).toEqual(frame(0, 160, 100, 50));
    expect(placed.get('right')).toEqual(columns.get('right'));
    expectNoOverlap(placed, boundsOf([...columns.values()]));
  });

  it('does not grow a block that lies on another one', () => {
    const layered = frames({ under: frame(0, 0, 100, 100), over: frame(10, 10, 50, 50), free: frame(0, 120, 100, 50) });

    expect(
      placeFrames(
        layered,
        new Map([
          ['over', 90],
          ['free', 10],
        ]),
      ).get('over'),
    ).toEqual(layered.get('over'));
  });
});

describe('The height that the lists of a block share', () => {
  it.each([
    ['is the same for all when all fit', 120, [10, 40, 20], [40, 40, 40]],
    ['is the same for all when all need more', 120, [100, 200, 50], [40, 40, 40]],
    ['keeps a short list whole next to a long one', 120, [10, 400], [10, 110]],
    ['keeps every list whole when the block has exactly what they need', 100, [30, 70], [30, 70]],
    ['shares the rest again among the others', 120, [10, 45, 60], [10, 45, 65]],
    ['is nothing in a block without room', 0, [10, 20], [0, 0]],
    ['belongs to a single list', 120, [300], [120]],
  ])('%s', (_, available, needs, shares) => {
    expect(shareHeight(available, needs)).toEqual(shares);
  });
});
