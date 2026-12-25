import type { PrintScale, PrintSize } from '@lorewyrm/design-system';

export type Frame = { x: number; y: number; width: number; height: number };

type Placed = Frame & { id: string };

const tolerance = 0.5;

export function boundsOf(frames: readonly Frame[]): Frame {
  const x = Math.min(...frames.map((frame) => frame.x));
  const y = Math.min(...frames.map((frame) => frame.y));
  return {
    x,
    y,
    width: Math.max(...frames.map((frame) => frame.x + frame.width)) - x,
    height: Math.max(...frames.map((frame) => frame.y + frame.height)) - y,
  };
}

export function scalesOf(pages: readonly (readonly Frame[])[], bodies: readonly PrintSize[]): PrintScale[] {
  const stretched = pages.map((frames, index) => {
    const bounds = boundsOf(frames);
    return { x: bodies[index]!.width / bounds.width, y: bodies[index]!.height / bounds.height };
  });
  const text = Math.min(...stretched.flatMap(({ x, y }) => [x, y]));
  return stretched.map((scale) => ({ text, ...scale }));
}

const sharesColumn = (a: Frame, b: Frame) => a.x < b.x + b.width - tolerance && b.x < a.x + a.width - tolerance;

const isAbove = (a: Frame, b: Frame) => sharesColumn(a, b) && a.y + a.height <= b.y + tolerance;

const overlaps = (a: Frame, b: Frame) => sharesColumn(a, b) && !isAbove(a, b) && !isAbove(b, a);

const byReadingOrder = (a: Frame, b: Frame) => a.y - b.y || a.x - b.x;

export function shareHeight(available: number, needs: readonly number[]): number[] {
  const share = Math.max(0, available) / needs.length;
  const larger = needs.filter((need) => need > share);
  if (larger.length === 0 || larger.length === needs.length) {
    return needs.map(() => share);
  }
  const kept = needs.reduce((total, need) => (need > share ? total : total + need), 0);
  const rest = shareHeight(available - kept, larger);
  return needs.map((need) => (need > share ? rest.shift()! : need));
}

export function placeFrames(
  frames: ReadonlyMap<string, Frame>,
  needs: ReadonlyMap<string, number>,
): Map<string, Frame> {
  const ordered: Placed[] = [...frames].map(([id, frame]) => ({ id, ...frame })).sort(byReadingOrder);
  if (ordered.length === 0) {
    return new Map();
  }
  const page = boundsOf(ordered);
  const bottom = page.y + page.height;
  const movable = ordered.filter((block) => !ordered.some((other) => other !== block && overlaps(block, other)));
  const needOf = (block: Placed) => (movable.includes(block) ? (needs.get(block.id) ?? block.height) : block.height);
  const heights = new Map(ordered.map((block) => [block, Math.min(block.height, needOf(block))]));
  const gap = (above: Frame, below: Frame) => below.y - above.y - above.height;
  const touches = (above: Placed, below: Placed) =>
    isAbove(above, below) && !ordered.some((between) => isAbove(above, between) && isAbove(between, below));

  const earliestTops = () => {
    const tops = new Map<Placed, number>();
    for (const block of ordered) {
      const limits = ordered
        .filter((other) => touches(other, block))
        .map((other) => tops.get(other)! + heights.get(other)! + gap(other, block));
      tops.set(block, Math.max(page.y, ...limits));
    }
    return tops;
  };
  const latestBottoms = () => {
    const bottoms = new Map<Placed, number>();
    for (const block of [...ordered].reverse()) {
      const limits = ordered
        .filter((other) => touches(block, other))
        .map((other) => bottoms.get(other)! - heights.get(other)! - gap(block, other));
      bottoms.set(block, Math.min(bottom, ...limits));
    }
    return bottoms;
  };

  for (const block of ordered.filter((candidate) => needOf(candidate) > candidate.height)) {
    const available = latestBottoms().get(block)! - earliestTops().get(block)!;
    heights.set(block, Math.min(needOf(block), Math.max(block.height, available)));
  }

  const latest = latestBottoms();
  const placed = new Map<Placed, { y: number; end: number }>();
  for (const block of ordered) {
    const height = heights.get(block)!;
    const lower = Math.max(
      page.y,
      ...ordered.filter((other) => touches(other, block)).map((other) => placed.get(other)!.end + gap(other, block)),
    );
    const y = Math.min(Math.max(block.y, lower), latest.get(block)! - height);
    const end = Math.min(Math.max(block.y + block.height, y + height), latest.get(block)!);
    placed.set(block, { y, end });
  }

  return new Map(
    ordered.map((block) => {
      const { y, end } = placed.get(block)!;
      return [block.id, { x: block.x, y, width: block.width, height: end - y }];
    }),
  );
}
