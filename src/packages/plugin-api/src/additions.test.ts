import { describe, expect, it } from 'vitest';

import { additionKindErrors, additionOutcome, additionTermsErrors, itemContentOf, mayHold } from './additions.ts';
import { packReferenceErrors } from './pack-references.ts';
import { verifyPluginContract } from './testing/index.ts';
import { scriptBundle } from './testing/repository.ts';
import type { AdditionKind, AdditionWay, Entry, GoldenCase, ItemContent } from './v1/schema-types.ts';

const coins = [
  { key: 'shells', label: { en: 'sh' }, value: 1 },
  { key: 'pearls', label: { en: 'pe' }, value: 10 },
];
const kind: AdditionKind = {
  id: 'tune',
  label: { en: 'Tune' },
  from: { types: ['tune'] },
  terms: true,
  currencies: coins,
};
const sheet: AdditionWay = {
  id: 'sheet',
  label: 'From a sheet',
  cost: { amount: 3, currency: 'shells' },
  consumes: 'sheet-1',
  roll: { label: 'Nerve', target: 12, loses: ['item'] },
};

describe('additionOutcome', () => {
  it('adds the entry and takes cost and item without a roll', () => {
    expect(additionOutcome({ ...sheet, roll: undefined }, undefined)).toEqual({ added: true, takes: ['cost', 'item'] });
  });

  it('adds the entry and takes everything when the roll reaches the target', () => {
    expect(additionOutcome(sheet, 12)).toEqual({ added: true, takes: ['cost', 'item'] });
  });

  it('takes only what the roll loses when it fails, and a missing total fails', () => {
    expect(additionOutcome(sheet, 11)).toEqual({ added: false, takes: ['item'] });
    expect(additionOutcome(sheet, undefined)).toEqual({ added: false, takes: ['item'] });
    expect(additionOutcome({ ...sheet, roll: { ...sheet.roll!, loses: [] } }, 3)).toEqual({ added: false, takes: [] });
  });

  it('takes nothing a way does not ask', () => {
    expect(additionOutcome({ id: 'free', label: 'Free' }, undefined)).toEqual({ added: true, takes: [] });
  });
});

describe('item contents', () => {
  const entry = (id: string, type: string): Entry => ({ id, type, name: { en: id } });
  const contents: ItemContent[] = [
    { items: { types: ['page'] }, holds: { types: ['tune'] }, label: { en: 'Tune' } },
    { items: { types: ['page', 'slate'] }, holds: { types: ['chart'] }, label: { en: 'Chart' } },
  ];

  it('takes the first rule whose items match', () => {
    expect(itemContentOf(contents, entry('x:page:a', 'page'))?.label.en).toBe('Tune');
    expect(itemContentOf(contents, entry('x:slate:a', 'slate'))?.label.en).toBe('Chart');
    expect(itemContentOf(contents, entry('x:rope:a', 'rope'))).toBeUndefined();
    expect(itemContentOf(undefined, entry('x:page:a', 'page'))).toBeUndefined();
  });

  it('lets an item hold only what its rule allows', () => {
    expect(mayHold(contents, entry('x:page:a', 'page'), entry('x:tune:a', 'tune'))).toBe(true);
    expect(mayHold(contents, entry('x:page:a', 'page'), entry('x:chart:a', 'chart'))).toBe(false);
    expect(mayHold(contents, entry('x:rope:a', 'rope'), entry('x:tune:a', 'tune'))).toBe(false);
  });
});

describe('additionKindErrors', () => {
  it('checks the currencies of a kind with terms like those of crafting', () => {
    expect(additionKindErrors(kind)).toEqual([]);
    expect(additionKindErrors({ ...kind, currencies: [{ ...coins[1]!, value: 10 }] })).toEqual([
      expect.stringContaining('no coin has the value 1'),
    ]);
  });

  it('refuses currencies without terms', () => {
    expect(additionKindErrors({ ...kind, terms: undefined })).toEqual([expect.stringContaining('set terms: true')]);
    expect(additionKindErrors({ ...kind, terms: undefined, currencies: undefined })).toEqual([]);
  });

  it('reports them as errors of the pack', () => {
    expect(packReferenceErrors({ entries: [], additionKinds: [{ ...kind, terms: false }] })).toEqual([
      expect.stringContaining("addition kind 'tune' has currencies but no terms"),
    ]);
  });
});

describe('additionTermsErrors', () => {
  const asked = ['x:tune:a', 'x:tune:b'];

  it('accepts open, locked and left out entries', () => {
    expect(
      additionTermsErrors(kind, asked, {
        offered: true,
        entries: { 'x:tune:a': { ways: [sheet] }, 'x:tune:b': { locked: 'No.' } },
      }),
    ).toEqual([]);
    expect(additionTermsErrors(kind, [], { offered: false })).toEqual([]);
  });

  it.each([
    [{ offered: true, entries: { 'x:tune:c': { locked: 'No.' } } }, 'was not asked'],
    [{ offered: false, entries: { 'x:tune:a': { locked: 'No.' } } }, 'not offered'],
    [{ offered: true, entries: { 'x:tune:a': { ways: [sheet, sheet] } } }, 'two ways "sheet"'],
    [
      { offered: true, entries: { 'x:tune:a': { ways: [{ ...sheet, cost: { amount: 1, currency: 'gold' } }] } } },
      'costs "gold"',
    ],
    [{ offered: true, entries: { 'x:tune:a': { ways: [{ ...sheet, consumes: undefined }] } } }, 'loses "item"'],
  ])('refuses %j', (terms, message) => {
    expect(additionTermsErrors(kind, asked, terms).join(' ')).toContain(message);
  });

  it('refuses terms for a kind without terms', () => {
    expect(additionTermsErrors({ ...kind, terms: undefined }, asked, { offered: true })).toEqual([
      expect.stringContaining('Set terms on the kind'),
    ]);
  });
});

describe('verifyPluginContract', () => {
  const answer = { offered: true, entries: { 'ferry:tune:a': { ways: [{ id: 'elder', label: 'Elder' }] } } };
  const bundle = (hook: boolean, kinds: AdditionKind[]) => {
    const built = scriptBundle(
      'ferry',
      `definePlugin({ deriveStats: () => ({ values: {} }), resolveRoll: () => ({ dice: [] })${
        hook ? `, additionTerms: () => (${JSON.stringify(answer)})` : ''
      } });`,
      '1.65',
    );
    return { ...built, pack: { ...built.pack, additionKinds: kinds } };
  };
  const golden: GoldenCase = {
    name: 'a tune',
    operation: 'additionTerms',
    seed: 0,
    input: {
      character: { systemId: 'ferry', values: {}, choices: {}, entries: [] },
      kind: 'tune',
      entries: ['ferry:tune:a'],
    },
    expected: answer,
  };
  const problemsOf = (hook: boolean, kinds: AdditionKind[], cases: GoldenCase[]) =>
    verifyPluginContract(bundle(hook, kinds), cases).filter((failure) => failure.includes('additionTerms'));

  it('asks for a golden case when a kind has terms and the plugin has the hook', () => {
    expect(problemsOf(true, [kind], [])).toEqual([expect.stringContaining('add a golden case of additionTerms')]);
    expect(problemsOf(true, [kind], [golden])).toEqual([]);
  });

  it('refuses a kind with terms without the hook, and the hook without such a kind', () => {
    expect(problemsOf(false, [kind], [])).toEqual([expect.stringContaining('has no hook additionTerms')]);
    expect(problemsOf(true, [{ ...kind, terms: undefined, currencies: undefined }], [])).toEqual([
      expect.stringContaining('Set terms on a kind'),
    ]);
  });

  it('checks the answer of a golden case', () => {
    const failures = verifyPluginContract(bundle(true, [{ ...kind, terms: undefined, currencies: undefined }]), [
      golden,
    ]);
    expect(failures).toContain(
      'ferry / a tune: the hook answers terms for a kind without terms: true, which the app never asks. Set terms on the kind.',
    );
  });
});
