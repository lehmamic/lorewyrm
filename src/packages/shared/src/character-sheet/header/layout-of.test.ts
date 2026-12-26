import { describe, expect, it } from 'vitest';

import type { HeaderLayout } from '@lorewyrm/plugin-api';

import { layoutOf } from './layout-of';

const blocksOf = ({ rows }: HeaderLayout) =>
  rows.map(({ columns }) =>
    columns.map(({ width = 'normal', blocks }) => [
      width,
      ...blocks.map((block) => ('part' in block ? block.part : `#${block.section}`)),
    ]),
  );

describe('layoutOf', () => {
  it('arranges every place of an older header', () => {
    const layout = layoutOf({
      identity: 'who',
      progress: 'growth',
      hitPoints: 'health',
      atZero: 'brink',
      core: ['powers', 'states'],
    });

    expect(blocksOf(layout)).toEqual([
      [
        ['wide', 'avatar', 'name', '#who', 'status', '#growth', 'rests'],
        ['normal', 'hitPoints'],
      ],
      [
        ['normal', '#powers'],
        ['normal', '#states'],
      ],
    ]);
    expect(layout.compact).toBeUndefined();
  });

  it('has only the parts of the app for a header that names nothing', () => {
    expect(blocksOf(layoutOf({}))).toEqual([[['wide', 'avatar', 'name', 'status', 'rests']]]);
  });

  it('takes the layout of the plugin as it is when it places the name', () => {
    const layout: HeaderLayout = { rows: [{ columns: [{ id: 'me', blocks: [{ part: 'name' }] }] }] };

    expect(layoutOf({ layout })).toBe(layout);
  });

  it('puts a missing name on top, also on small screens', () => {
    const layout = layoutOf({
      layout: {
        rows: [{ columns: [{ id: 'values', blocks: [{ section: 'powers' }] }] }],
        compact: ['values'],
      },
    });

    expect(blocksOf(layout)).toEqual([[['wide', 'name']], [['normal', '#powers']]]);
    expect(layout.compact).toEqual(['app.name', 'values']);
  });
});
