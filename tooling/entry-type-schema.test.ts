import { describe, expect, it } from 'vitest';

import { schemaErrors } from '../src/packages/cli/src/schema-errors.ts';

const charm = { type: 'spell', name: { en: 'Charm' }, plural: { en: 'Charms' } };

const errorsOf = (...entryTypes: unknown[]) => schemaErrors('PluginPack', { entries: [], entryTypes });

describe('the entry types of a pack', () => {
  it.each([
    ['without an icon', charm],
    ['with an icon of the app', { ...charm, icon: { name: 'flame' } }],
    ['with a shape of its own', { ...charm, icon: { path: 'M4 4l16 16' } }],
  ])('take a type %s', (_, type) => {
    expect(errorsOf(type)).toEqual([]);
  });

  it.each([
    ['without a plural', { type: 'spell', name: { en: 'Charm' } }],
    ['without a name', { type: 'spell', plural: { en: 'Charms' } }],
    ['without its type', { name: { en: 'Charm' }, plural: { en: 'Charms' } }],
    ['without an English name', { ...charm, name: { de: 'Zauberwerk' } }],
    ['with a type that is no slug', { ...charm, type: 'Spell' }],
    ['with an icon of both kinds', { ...charm, icon: { name: 'flame', path: 'M4 4l16 16' } }],
    ['with an unknown icon name', { ...charm, icon: { name: 'no-such-icon' } }],
    ['with a path that is too long', { ...charm, icon: { path: `M0 0${'h1'.repeat(1000)}` } }],
    ['with an unknown part', { ...charm, color: 'red' }],
  ])('refuse a type %s', (_, type) => {
    expect(errorsOf(type)).not.toEqual([]);
  });

  it('are at most 100', () => {
    const types = Array.from({ length: 101 }, (_, index) => ({ ...charm, type: `type-${index}` }));

    expect(errorsOf(...types)).not.toEqual([]);
  });
});
