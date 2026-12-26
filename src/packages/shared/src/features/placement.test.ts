import { describe, expect, it } from 'vitest';

import { placementOf } from './placement';

const list = (key: string) => ({
  members: [{ key, step: { id: 's', kind: 'choices' as const, label: { en: 'S' } }, choice: pick }],
});
const pick = { id: 'word', type: 'pick' as const, count: 1 };
const traced = [{ id: 'x:tool:a', sources: [{ from: 'x:calling:one', root: 'x:calling:one' }] }];
const fields = [
  { id: 'notes', tab: 'deeds', isGrouped: false, entryIds: [] },
  { id: 'tools', tab: 'kit', isGrouped: false, entryIds: ['x:tool:a'] },
];

describe('A choice without a visible feature', () => {
  it('goes to the first grouped field', () => {
    const grouped = { id: 'features', tab: 'gifts', isGrouped: true, entryIds: [] };

    expect(placementOf(list('create#word'), [...fields, grouped], traced, 'deeds')).toEqual({
      kind: 'field',
      fieldId: 'features',
    });
  });

  it('goes to the tab that shows what its owner grants', () => {
    expect(placementOf(list('x:calling:one#word'), fields, traced, 'deeds')).toEqual({ kind: 'tab', tabId: 'kit' });
  });

  it('goes to the default tab, or to the end of a sheet without tabs', () => {
    expect(placementOf(list('create#word'), fields, traced, 'deeds')).toEqual({ kind: 'tab', tabId: 'deeds' });
    expect(placementOf(list('create#word'), fields, traced, null)).toEqual({ kind: 'sheet' });
  });
});
