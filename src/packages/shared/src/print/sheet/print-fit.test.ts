import { describe, expect, it } from 'vitest';

import { printDensities } from './print-density';
import { nextFit, type PartFit } from './print-fit';

const last = printDensities.length - 1;

function run(total: number, fitting: number, overflows: (fit: PartFit) => boolean): PartFit[] {
  const steps: PartFit[] = [{ kind: 'measuring' }];
  while (steps.at(-1)!.kind !== 'settled' && steps.length < 100) {
    steps.push(nextFit(steps.at(-1)!, { overflows: overflows(steps.at(-1)!), fitting, total }));
  }
  return steps;
}

describe('The fit of a list or table', () => {
  it('keeps everything that fits at the normal density', () => {
    expect(run(8, 8, () => false).at(-1)).toEqual({ kind: 'settled', density: 0, shown: 8 });
  });

  it('tries every density before it leaves entries out', () => {
    const steps = run(8, 5, (fit) => fit.kind !== 'trying' || fit.shown === null || fit.shown > 3);

    expect(steps.slice(1, last + 1)).toEqual(
      printDensities.slice(1).map((_, index) => ({ kind: 'trying', density: index + 1, shown: null })),
    );
    expect(steps.slice(last + 1)).toEqual([
      { kind: 'trying', density: last, shown: 5 },
      { kind: 'trying', density: last, shown: 4 },
      { kind: 'trying', density: last, shown: 3 },
      { kind: 'settled', density: last, shown: 3 },
    ]);
  });

  it('always ends, also when not even the note fits', () => {
    expect(run(8, 8, () => true).at(-1)).toEqual({ kind: 'settled', density: last, shown: 0 });
  });
});
