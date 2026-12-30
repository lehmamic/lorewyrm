import { describe, expect, it } from 'vitest';

import type { SheetField, SheetHeader, SheetSection } from '@lorewyrm/plugin-api';

import { packFind } from '../../rule-engine/pack-find';
import type { SheetContent } from '../sheet-content';
import { placedSectionIds, placeSections } from './place-sections';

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
const contentWith = (vigour: number): SheetContent => ({
  character: { systemId: 'tide', values: {}, choices: {}, entries: [] },
  data: {
    stats: { values: {}, resources: { vigour: { max: vigour }, dice: { max: 2 } } },
    rolls: [],
    hasFailed: false,
  },
  find: packFind(() => null, {}),
});
const content = contentWith(12);
const ids = (sections: readonly SheetSection[]) => sections.map(({ id }) => id);

describe('placeSections', () => {
  it('leaves every section where it is without a header', () => {
    expect(placeSections({}, shown, content)).toEqual({ header: null, others: shown });
  });

  it('takes every placed section out of the others, core in the order of the header', () => {
    const { header: placed, others } = placeSections({ header }, shown, content);

    expect(placed?.identity?.id).toBe('who');
    expect(placed?.progress?.id).toBe('growth');
    expect(placed?.hitPoints).toMatchObject({ section: { id: 'health' }, field: points, others: [dice] });
    expect(placed?.atZero?.id).toBe('dying');
    expect(ids(placed!.sections)).toEqual(['who', 'growth', 'states', 'might']);
    expect(ids(others)).toEqual(['rest-of-it']);
  });

  it('fills only the places the header names', () => {
    const { header: placed, others } = placeSections({ header: { core: ['might'] } }, shown, content);

    expect(placed).toMatchObject({ sections: [shown[4]] });
    expect(placed?.identity).toBeUndefined();
    expect(ids(others)).toEqual(['who', 'growth', 'health', 'dying', 'states', 'rest-of-it']);
  });

  it('has no section for 0 when that section shows nothing', () => {
    const { header: placed, others } = placeSections(
      { header },
      shown.filter(({ id }) => id !== 'dying'),
      content,
    );

    expect(placed?.atZero).toBeUndefined();
    expect(ids(others)).toEqual(['rest-of-it']);
  });

  it('leaves the section for 0 where it is when the hit point section shows nothing', () => {
    const { header: placed, others } = placeSections(
      { header },
      shown.filter(({ id }) => id !== 'health'),
      content,
    );

    expect(placed?.hitPoints).toBeUndefined();
    expect(ids(others)).toEqual(['dying', 'rest-of-it']);
  });

  it('has a card only while its hit point field is shown', () => {
    const hiding = shown.map((each) =>
      each.id === 'health' ? section('health', [{ ...points, hideEmpty: true }, dice]) : each,
    );

    expect(placeSections({ header }, hiding, content).header?.hitPoints?.field.id).toBe('hp');
    const { header: placed, others } = placeSections({ header }, hiding, contentWith(0));
    expect(placed?.hitPoints).toBeUndefined();
    expect(ids(others)).toEqual(['health', 'dying', 'rest-of-it']);
  });
});

describe('placeSections with a layout', () => {
  it('takes the sections of the layout out of the others', () => {
    const { header: placed, others } = placeSections(
      {
        header: {
          identity: 'who',
          layout: { rows: [{ columns: [{ id: 'side', blocks: [{ section: 'who' }, { section: 'states' }] }] }] },
        },
      },
      shown,
      content,
    );

    expect(ids(placed!.sections)).toEqual(['who', 'states']);
    expect(ids(others)).toEqual(['growth', 'health', 'dying', 'might', 'rest-of-it']);
  });
});

describe('placedSectionIds', () => {
  it('counts the sections of the places and of the layout', () => {
    expect(
      placedSectionIds({
        identity: 'who',
        core: ['might'],
        layout: { rows: [{ columns: [{ id: 'side', blocks: [{ part: 'rests' }, { section: 'states' }] }] }] },
      }),
    ).toEqual(['who', 'might', 'states']);
  });
});
