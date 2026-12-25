import { printDensities } from './print-density';

export type PartFit =
  | { kind: 'measuring' }
  | { kind: 'trying'; density: number; shown: number | null }
  | { kind: 'settled'; density: number; shown: number };

export type PartMeasure = { overflows: boolean; fitting: number; total: number };

export function nextFit(fit: PartFit, { overflows, fitting, total }: PartMeasure): PartFit {
  if (fit.kind === 'settled') {
    return fit;
  }
  const { density, shown } = fit.kind === 'trying' ? fit : { density: 0, shown: null };
  if (!overflows) {
    return { kind: 'settled', density, shown: shown ?? total };
  }
  if (density < printDensities.length - 1) {
    return { kind: 'trying', density: density + 1, shown: null };
  }
  if (shown === null) {
    return { kind: 'trying', density, shown: Math.max(0, Math.min(fitting, total - 1)) };
  }
  return shown > 0 ? { kind: 'trying', density, shown: shown - 1 } : { kind: 'settled', density, shown };
}

const tolerance = 1;

function firstOutside(children: readonly Element[], area: Area): number {
  return children.findIndex((child) => {
    const { bottom, right } = child.getBoundingClientRect();
    return bottom > area.bottom + tolerance || right > area.right + tolerance;
  });
}

type Area = Pick<DOMRect, 'bottom' | 'right'>;

export function measureItems(list: Element, area: Area = list.getBoundingClientRect()) {
  const children = [...list.children];
  const outside = firstOutside(children, area);
  return { overflows: outside >= 0, fitting: outside < 0 ? children.length : outside };
}

export function measureRows(box: Element) {
  const area = box.getBoundingClientRect();
  const table = box.firstElementChild!;
  const { fitting } = measureItems(table.querySelector('tbody')!, area);
  return { overflows: table.getBoundingClientRect().height > area.height + tolerance, fitting };
}

export function naturalGrowth(element: Element): number {
  const height = element.getBoundingClientRect().height;
  element.setAttribute('data-natural', '');
  const natural = element.getBoundingClientRect().height;
  element.removeAttribute('data-natural');
  return natural - height || 0;
}
