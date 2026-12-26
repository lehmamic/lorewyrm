import { describe, expect, it } from 'vitest';

import type { HeaderLayout } from '@lorewyrm/plugin-api';

import { filledLayout } from './filled-layout';

const layout: HeaderLayout = {
  rows: [
    {
      columns: [
        { id: 'me', blocks: [{ part: 'avatar' }, { part: 'name' }, { section: 'who' }] },
        { id: 'camp', blocks: [{ part: 'rests' }] },
      ],
    },
    { columns: [{ id: 'values', blocks: [{ section: 'powers' }] }] },
  ],
  compact: ['values', 'camp', 'me'],
};

describe('filledLayout', () => {
  it('keeps what is there', () => {
    expect(filledLayout(layout, new Set(['who', 'powers']), new Set(['avatar', 'name', 'rests']))).toEqual(layout);
  });

  it('drops empty blocks, then empty columns and rows', () => {
    expect(filledLayout(layout, new Set(), new Set(['name']))).toEqual({
      rows: [{ columns: [{ id: 'me', blocks: [{ part: 'name' }] }] }],
      compact: ['me'],
    });
  });
});
