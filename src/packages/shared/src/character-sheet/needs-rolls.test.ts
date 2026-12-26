import { describe, expect, it } from 'vitest';

import type { SheetField, SheetSection } from '@lorewyrm/plugin-api';

import { needsRolls } from './use-character-sheet';

const sheet = (field: Partial<SheetField>): SheetSection[] => [
  {
    id: 'own',
    label: { en: 'Own' },
    fields: [{ id: 'wit', widget: 'number', bind: 'values.wit', ...field }],
  },
];

describe('needsRolls', () => {
  it.each<Partial<SheetField>>([{ roll: 'wit' }, { rolls: ['wit'] }, { widget: 'attacks' }])(
    'asks for the rolls of a sheet with the field %o',
    (field) => {
      expect(needsRolls(sheet(field))).toBe(true);
    },
  );

  it('asks for none without a roll', () => {
    expect(needsRolls(sheet({}))).toBe(false);
  });
});
