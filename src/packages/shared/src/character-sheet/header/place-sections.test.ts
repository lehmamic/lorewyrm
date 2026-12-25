import { describe, expect, it } from 'vitest';

import type { SheetField, SheetHeader, SheetSection } from '@lorewyrm/plugin-api';

import { placeSections } from './place-sections';

const points: SheetField = { id: 'hp', widget: 'hit-points', bind: 'resources.vigour' };
const dice: SheetField = { id: 'dice', widget: 'resource-list', bind: 'resources.dice' };
const note: SheetField = { id: 'note', widget: 'text', bind: 'data.note' };

const section = (id: string, fields: [SheetField, ...SheetField[]] = [note]): SheetSection => ({
  id,
  label: { en: id },
  fields,
});
const shown = [
  section('who'),
  section('growth'),
  section('health', [points, dice]),
  section('dying'),
  section('might'),
  section('states'),
  section('rest-of-it'),
];
const header: SheetHeader = {
  identity: 'who',
  progress: 'growth',
  hitPoints: 'health',
  atZero: 'dying',
  core: ['states', 'might'],
};
const ids = (sections: readonly SheetSection[]) => sections.map(({ id }) => id);

describe('placeSections', () => {
  it('leaves every section where it is without a header', () => {
    expect(placeSections({}, shown)).toEqual({ header: null, others: shown });
  });

  it('takes every placed section out of the others, core in the order of the header', () => {
    const { header: placed, others } = placeSections({ header }, shown);

    expect(placed?.identity?.id).toBe('who');
    expect(placed?.progress?.id).toBe('growth');
    expect(placed?.hitPoints).toMatchObject({ section: { id: 'health' }, field: points, others: [dice] });
    expect(placed?.atZero?.id).toBe('dying');
    expect(ids(placed!.core)).toEqual(['states', 'might']);
    expect(ids(others)).toEqual(['rest-of-it']);
  });

  it('fills only the places the header names', () => {
    const { header: placed, others } = placeSections({ header: { core: ['might'] } }, shown);

    expect(placed).toEqual({ core: [shown[4]] });
    expect(ids(others)).toEqual(['who', 'growth', 'health', 'dying', 'states', 'rest-of-it']);
  });

  it('has no section for 0 when that section shows nothing', () => {
    const { header: placed, others } = placeSections(
      { header },
      shown.filter(({ id }) => id !== 'dying'),
    );

    expect(placed?.atZero).toBeUndefined();
    expect(ids(others)).toEqual(['rest-of-it']);
  });
});
