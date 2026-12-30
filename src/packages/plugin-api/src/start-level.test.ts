import { describe, expect, it } from 'vitest';

import { startLevelErrors } from './start-level.ts';
import type { Workflow } from './v1/schema-types.ts';

const label = { en: 'Label' };
const workflow = (kind: 'create' | 'advance'): Workflow => ({
  id: kind,
  label,
  kind,
  steps: [{ id: 'review', label, kind: 'review' }],
});

describe('startLevelErrors', () => {
  it.each([
    ['no start level', undefined, [workflow('create')]],
    ['only the first level', 1, [workflow('create')]],
    ['a level-up', 5, [workflow('create'), workflow('advance')]],
  ])('accepts %s', (_, maxStartLevel, workflows) => {
    expect(startLevelErrors({ maxStartLevel }, { entries: [], workflows })).toEqual([]);
  });

  it('refuses a start level that no level-up leads to', () => {
    expect(startLevelErrors({ maxStartLevel: 2 }, { entries: [], workflows: [workflow('create')] })).toEqual([
      'maxStartLevel needs a workflow of the kind advance, the creation goes through its level-ups',
    ]);
  });
});
