import { describe, expect, it } from 'vitest';

import type { EntryView, EntryViewFact } from '@lorewyrm/plugin-api';

import type { Localize } from '../rule-engine/use-localize';
import { readEntryView } from './read-entry-view';

const label = { en: 'Value', de: 'Wert' };
const german: Localize = (text) => text.de ?? text.en;

function factOf(fact: Partial<EntryViewFact>, data: Record<string, unknown>) {
  const view: EntryView = { facts: [{ id: 'value', label, path: 'value', ...fact }] };
  return readEntryView(view, data, german).facts[0]?.value ?? null;
}

describe('readEntryView', () => {
  it.each([
    [undefined, 'Action', 'Action'],
    [undefined, 0, '0'],
    ['text', 17, '17'],
    ['text', '', null],
    ['text', true, null],
    ['text', ['a'], null],
    ['text', { a: 1 }, null],
    ['signed', 3, '+3'],
    ['signed', -2, '\u22122'],
    ['signed', '3', null],
    ['fraction', 0.125, '1/8'],
    ['fraction', 0.25, '1/4'],
    ['fraction', 0.5, '1/2'],
    ['fraction', 4, '4'],
    ['fraction', '1/3', '1/3'],
    ['fraction', null, null],
    ['roman', 4, null],
    ['constructor', 4, null],
  ])('formats %s of %j as %j', (format, value, expected) => {
    expect(factOf({ format }, { value })).toBe(expected);
  });

  it('joins the labels of the flags that are true in their order', () => {
    const flags: EntryViewFact['flags'] = [
      { key: 'verbal', label: { en: 'V' } },
      { key: 'somatic', label: { en: 'S', de: 'G' } },
      { key: 'toString', label: { en: 'never' } },
    ];
    const fact = { format: 'flags', flags, detail: 'value.note' };

    expect(factOf(fact, { value: { somatic: true, verbal: true, note: 'a feather' } })).toBe('V, G (a feather)');
    expect(factOf(fact, { value: { somatic: 'yes', verbal: 1, note: 'a feather' } })).toBeNull();
    expect(factOf(fact, { value: 'V only' })).toBe('V only');
    expect(factOf({ format: 'flags' }, { value: { verbal: true } })).toBeNull();
    expect(factOf(fact, { value: 3 })).toBeNull();
  });

  const currencies = [{ key: 'crown', label: { en: 'cr', de: 'Kr' } }];

  it.each([
    [{ amount: 75, currency: 'crown' }, '75 Kr'],
    [{ amount: 0.5, currency: 'crown' }, '0.5 Kr'],
    [{ amount: 75, currency: 'pearl' }, null],
    [{ amount: '75', currency: 'crown' }, null],
    [{ amount: 75 }, null],
    [75, null],
    ['75 cr', null],
  ])('shows the price %j as %j', (value, expected) => {
    expect(factOf({ format: 'price', currencies }, { value })).toBe(expected);
  });

  it('adds a detail only to a value that exists', () => {
    expect(factOf({ detail: 'dice' }, { value: 9, dice: '2d8' })).toBe('9 (2d8)');
    expect(factOf({ detail: 'dice' }, { value: 9, dice: { count: 2 } })).toBe('9');
    expect(factOf({ detail: 'dice' }, { dice: '2d8' })).toBeNull();
  });

  it.each(['missing', 'value.deeper', 'constructor.name', '__proto__.constructor', 'list.0', 'list.length'])(
    'finds nothing at %s',
    (path) => {
      expect(factOf({ path }, { value: 'text', list: ['a'] })).toBeNull();
    },
  );

  it('shows a badge only for true and passes on what belongs in lists only', () => {
    const badges = ['yes', 'one', 'no'].map((id) => ({ id, label, path: `is.${id}`, listOnly: true }));

    expect(readEntryView({ badges }, { is: { yes: true, one: 1, no: false } }, german).badges).toEqual([
      { id: 'yes', label: 'Wert', isListOnly: true },
    ]);
  });

  it('leaves out scores without a number', () => {
    const score = (id: string) => ({ id, label, score: `${id}.score`, modifier: `${id}.mod`, save: `${id}.save` });
    const data = { str: { score: 12, mod: 1, save: '3' }, dex: { score: '8' } };

    expect(readEntryView({ scores: [score('str'), score('dex'), score('con')] }, data, german)).toEqual({
      isStatblock: true,
      subtitle: null,
      facts: [],
      badges: [],
      scores: [{ key: 'str', label: 'Wert', score: 12, modifier: 1, save: null }],
    });
  });

  it('reads the subtitle', () => {
    expect(readEntryView({ subtitle: { path: 'kind' } }, { kind: 'Beast' }, german).subtitle).toBe('Beast');
    expect(
      readEntryView({ subtitle: { path: 'kind', format: 'roman' } }, { kind: 'Beast' }, german).subtitle,
    ).toBeNull();
  });
});
