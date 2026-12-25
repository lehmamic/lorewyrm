import { type RefObject, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { type PaperFormat, printAreas, printPageSlack, type PrintSize } from '@lorewyrm/design-system';
import type { PrintBlock, PrintPart, SheetPrint } from '@lorewyrm/plugin-api';

import { isAbsentText, listItems, type PrintSheetContent } from './print-content';
import { measureItems, naturalGrowth, nextFit, type PartFit, type PartMeasure } from './print-fit';
import { boundsOf, type Frame, placeFrames, scalesOf, shareHeight } from './print-geometry';

export type PlacedPart = { block: PrintBlock; part: PrintPart; key: string };

type Layout = { frames: ReadonlyMap<string, Frame>; bases: ReadonlyMap<string, number> };

const pixelsPerMm = 96 / 25.4;
const largestFooterShare = 1 / 8;

export function partKey(block: PrintBlock, index: number): string {
  return `${block.id}-${index}`;
}

function partsOf({ blocks }: SheetPrint['pages'][number]): PlacedPart[] {
  return blocks.flatMap((block) => block.parts.map((part, index) => ({ block, part, key: partKey(block, index) })));
}

function isFitted({ part }: PlacedPart, content: PrintSheetContent): boolean {
  return (
    part.kind === 'attacks' ||
    part.kind === 'spells' ||
    (listItems(part, content) !== null && !isAbsentText(part, content))
  );
}

type FlexiblePart = { key: string; height: number; need: number | null };

type MeasuredBlock = { need: number; parts: FlexiblePart[] };

function measureBlock(root: Element, block: PrintBlock, unit: number): MeasuredBlock | null {
  const empty = root.querySelector(`[data-empty-block="${CSS.escape(block.id)}"]`);
  if (empty) {
    return { need: block.height - empty.getBoundingClientRect().height / unit, parts: [] };
  }
  const parts = block.parts.flatMap((part, index): FlexiblePart[] => {
    const key = partKey(block, index);
    const element = part.height ? null : root.querySelector(`[data-part="${CSS.escape(key)}"]`);
    if (!element) {
      return [];
    }
    const { height } = element.getBoundingClientRect();
    const fitted = element.querySelector('[data-fit]');
    return [{ key, height, need: fitted && Math.max(0, height + naturalGrowth(fitted)) }];
  });
  if (parts.every(({ need }) => need === null)) {
    return null;
  }
  const growth = parts.reduce((total, { height, need }) => total + (need ?? height) - height, 0);
  return { need: block.height + growth / unit, parts };
}

function basesOf(parts: readonly FlexiblePart[], growth: number): [key: string, basis: number][] {
  const fitted = parts.flatMap(({ key, height, need }) => (need === null ? [] : [{ key, height, need }]));
  const available = fitted.reduce((total, { height }) => total + height, growth);
  const shares = shareHeight(
    available,
    fitted.map(({ need }) => need),
  );
  return [
    ...parts.filter(({ need }) => need === null).map(({ key, height }): [string, number] => [key, height]),
    ...fitted.map(({ key }, index): [string, number] => [key, shares[index]!]),
  ];
}

type Sheet = { print: SheetPrint; content: PrintSheetContent; format: PaperFormat };

export function usePrintFit({ print, content, format }: Sheet) {
  const root = useRef<HTMLDivElement>(null);
  const [footers, setFooters] = useState<number[] | null>(null);
  const [marks, setMarks] = useState<number | null>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [fits, setFits] = useState<Readonly<Record<string, PartFit>>>({});

  const area: PrintSize = printAreas[format];
  const scales = useMemo(
    () =>
      scalesOf(
        print.pages.map(({ blocks }) => blocks),
        print.pages.map((_, index) => ({
          width: area.width,
          height: area.height - printPageSlack - (footers?.[index] ?? 0),
        })),
      ),
    [area, footers, print],
  );

  useLayoutEffect(() => {
    const sheet = root.current;
    if (!sheet) {
      return;
    }
    if (footers === null) {
      const elements = print.pages.map((_, index) => sheet.querySelector(`[data-footer="${index}"]`));
      const limit = area.height * largestFooterShare * pixelsPerMm;
      for (const footer of elements) {
        const list = footer?.querySelector('[data-marks-list]');
        if (!footer || !list || footer.getBoundingClientRect().height <= limit) {
          continue;
        }
        const total = Number(list.getAttribute('data-marks-list'));
        if (marks === null) {
          const bounds = footer.getBoundingClientRect();
          const allowed = { bottom: bounds.top + limit, right: bounds.right };
          setMarks(Math.min(measureItems(list, allowed).fitting, total - 1));
          return;
        }
        if (marks > 0) {
          setMarks(marks - 1);
          return;
        }
      }
      setFooters(elements.map((footer) => (footer?.getBoundingClientRect().height ?? 0) / pixelsPerMm));
    } else if (layout === null) {
      const frames = new Map<string, Frame>();
      const bases = new Map<string, number>();
      print.pages.forEach((page, index) => {
        const unit = scales[index]!.y * pixelsPerMm;
        const measured = page.blocks.flatMap((block) => {
          const result = measureBlock(sheet, block, unit);
          return result ? [{ block, ...result }] : [];
        });
        const own = new Map(page.blocks.map((block) => [block.id, block as Frame]));
        const placed = placeFrames(own, new Map(measured.map(({ block, need }) => [block.id, need])));
        placed.forEach((frame, id) => frames.set(`${index}/${id}`, frame));
        for (const { block, parts } of measured) {
          const growth = (placed.get(block.id)!.height - block.height) * unit;
          basesOf(parts, growth).forEach(([key, basis]) => bases.set(key, basis));
        }
      });
      setLayout({ frames, bases });
    }
  }, [area, footers, layout, marks, print, scales]);

  const setFit = useCallback((key: string, fit: PartFit) => setFits((current) => ({ ...current, [key]: fit })), []);

  const frameOf = (pageIndex: number, block: PrintBlock): Frame => {
    const origin = boundsOf(print.pages[pageIndex]!.blocks);
    const frame = layout?.frames.get(`${pageIndex}/${block.id}`) ?? block;
    return { x: frame.x - origin.x, y: frame.y - origin.y, width: frame.width, height: frame.height };
  };

  const isSettled =
    layout !== null &&
    print.pages.flatMap(partsOf).every((placed) => !isFitted(placed, content) || fits[placed.key]?.kind === 'settled');

  return {
    root,
    scales,
    marks,
    frameOf,
    basisOf: (key: string) => layout?.bases.get(key),
    fitOf: (key: string): PartFit => fits[key] ?? { kind: 'measuring' },
    setFit,
    isPlaced: layout !== null,
    isSettled,
  };
}

export type PartFitting = { fit: PartFit; isPlaced: boolean; onFit: (fit: PartFit) => void };

export type FitStep = PartFitting & {
  total: number;
  measure: (element: Element) => Omit<PartMeasure, 'total'>;
};

export function useFitStep(ref: RefObject<Element | null>, { fit, isPlaced, total, measure, onFit }: FitStep) {
  useLayoutEffect(() => {
    if (isPlaced && fit.kind !== 'settled' && ref.current) {
      onFit(nextFit(fit, { ...measure(ref.current), total }));
    }
  });
}
