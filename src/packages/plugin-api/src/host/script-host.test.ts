import { describe, expect, it } from 'vitest';

import { createFakeHost, createTestHostApi } from '../testing/index.ts';
import { scriptBundle, testShims } from '../testing/repository.ts';

const passThrough = `definePlugin({
  deriveStats(character) { return { values: character.values }; },
  resolveRoll(request, host) { const roll = host.dice.roll(request.roll.dice); return { type: 'check', total: roll.total, dice: roll.dice, outcome: null }; },
});`;

function failureOf(action: () => unknown): string {
  try {
    action();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error('expected an error');
}

describe('host scripts', () => {
  it('reject a result with a float and name its path', () => {
    const host = createFakeHost();
    host.load(scriptBundle('floaty', passThrough));

    const message = failureOf(() => host.call('floaty', 'deriveStats', { values: { speed: 7.5 } }));

    expect(message).toMatch(/^NON_INTEGER_RESULT: deriveStats\.values\.speed is 7\.5/);
  });

  it('refuse a plugin that loads modules, but not one that only mentions an import', () => {
    const host = createFakeHost();

    expect(failureOf(() => host.load(scriptBundle('loader', `${passThrough} import/**/('/x.js');`)))).toMatch(
      /^INVALID_PLUGIN: plugin loader must not load modules/,
    );
    expect(() => host.load(scriptBundle('trader', `${passThrough} 'You import goods.';`))).not.toThrow();
  });

  it('reject a plugin without a required hook', () => {
    const host = createFakeHost();

    expect(
      failureOf(() =>
        host.load(scriptBundle('partial', 'definePlugin({ deriveStats() { return { values: {} }; } });')),
      ),
    ).toMatch(/^INVALID_PLUGIN: plugin partial has no hook resolveRoll/);
  });

  it('run a plugin for an older minor and refuse a newer minor or major', () => {
    const host = createFakeHost();

    expect(() => host.load(scriptBundle('current', passThrough, '1.0'))).not.toThrow();
    expect(() => host.load(scriptBundle('previous', passThrough, '1.6'))).not.toThrow();
    expect(() => host.load(scriptBundle('before latest', passThrough, '1.64'))).not.toThrow();
    expect(() => host.load(scriptBundle('latest', passThrough, '1.65'))).not.toThrow();
    expect(failureOf(() => host.load(scriptBundle('newer', passThrough, '1.66')))).toMatch(/^UNSUPPORTED_API/);
    expect(failureOf(() => host.load(scriptBundle('future', passThrough, '9.0')))).toMatch(/^UNSUPPORTED_API/);
    expect(failureOf(() => host.load(scriptBundle('beta', passThrough, 'beta')))).toMatch(/^UNSUPPORTED_API/);
  });

  it('run a v1 and a v2 plugin side by side with the same result model', () => {
    const host = createFakeHost({ extraShims: [testShims.v2] });
    host.load(scriptBundle('one', passThrough, '1.0'));
    host.load(
      scriptBundle(
        'two',
        `definePlugin({ derive() { return { hp: 4 }; }, roll(request, host) { const r = host.dice.roll({ count: 1, sides: 6 }); return { type: 'check', total: r.total, dice: r.dice, outcome: null }; } });`,
        '2.0',
      ),
    );

    const v1 = host.call('one', 'resolveRoll', { roll: { dice: '1d6' } }, { seed: 3 }) as object;
    const v2 = host.call('two', 'resolveRoll', {}, { seed: 3 }) as object;

    expect(v1).toEqual(v2);
    expect(host.call('two', 'deriveStats', {})).toEqual({ values: { hp: 4 } });
  });

  it('report an operation without result, an unknown plugin and a missing optional hook', () => {
    const host = createFakeHost();
    host.load(scriptBundle('silent', 'definePlugin({ deriveStats() {}, resolveRoll() {} });'));
    host.load(scriptBundle('plain', passThrough));

    expect(failureOf(() => host.call('silent', 'deriveStats', {}))).toMatch(/^INVALID_RESULT: deriveStats/);
    expect(failureOf(() => host.call('silent', 'migrate', { character: undefined }))).toBe(
      'Plugin silent returned no result from migrate.',
    );
    expect(failureOf(() => host.call('missing', 'deriveStats', {}))).toMatch(/^UNKNOWN_PLUGIN/);
    expect(failureOf(() => host.call('plain', 'advanceCost', {}))).toMatch(/^UNSUPPORTED_OPERATION/);
    expect(failureOf(() => host.call('plain', 'describeRolls', {}))).toMatch(/^UNSUPPORTED_OPERATION/);
    expect(failureOf(() => host.call('plain', 'difficulty', { party: [], opponents: [] }))).toMatch(
      /^UNSUPPORTED_OPERATION/,
    );
    expect(failureOf(() => host.call('plain', 'readStatblock', { name: 'Toad' }))).toMatch(/^UNSUPPORTED_OPERATION/);
    expect(failureOf(() => host.call('plain', 'describeStatblock', { data: {} }))).toMatch(/^UNSUPPORTED_OPERATION/);
    expect(host.call('plain', 'validateChoices', {})).toEqual([]);
    expect(host.call('plain', 'options', {})).toEqual({});
    expect(host.call('plain', 'describeOptions', { entries: ['plain:item:a'] })).toEqual({});
    expect(host.call('plain', 'crafting', { entries: ['plain:item:a'] })).toEqual({});
    expect(host.call('plain', 'holding', { facilities: [], rules: [] })).toEqual({});
    expect(host.call('plain', 'hazard', { entry: 'plain:item:a', name: 'A', type: 'item', party: [] })).toEqual({});
    expect(host.call('plain', 'additionTerms', { character: {}, kind: 'lore', entries: [] })).toEqual({
      offered: false,
    });
    expect(host.call('plain', 'validateStep', {})).toEqual([]);
    expect(host.call('plain', 'migrate', { character: { values: { a: 1 } }, fromVersion: '0.1.0' })).toEqual({
      values: { a: 1 },
    });
    expect(host.call('plain', 'migrateStatblock', { data: { hp: 3 }, fromVersion: '0.1.0' })).toEqual({ hp: 3 });
  });

  it('migrate a stat block through the optional hook of API 1.14', () => {
    const host = createFakeHost();
    host.load(
      scriptBundle(
        'mover',
        `definePlugin({
          deriveStats() { return { values: {} }; },
          resolveRoll() { return null; },
          migrateStatblock(data, from) { return from === '1.0.0' ? { health: data.hp } : null; },
        });`,
        '1.14',
      ),
    );

    expect(host.call('mover', 'migrateStatblock', { data: { hp: 3 }, fromVersion: '1.0.0' })).toEqual({ health: 3 });
    expect(failureOf(() => host.call('mover', 'migrateStatblock', { data: {}, fromVersion: '1.1.0' }))).toMatch(
      /^INVALID_RESULT: migrateStatblock/,
    );
  });

  it('describe rolls and rate difficulty through the optional hooks of API 1.2', () => {
    const host = createFakeHost();
    host.load(
      scriptBundle(
        'rater',
        `definePlugin({
          deriveStats() { return { values: {} }; },
          resolveRoll() { return null; },
          describeRolls(request, host) { return request.rolls.map((roll) => ({ id: roll.id, type: roll.type, text: roll.dice + ' ' + host.locale })); },
          difficulty(request) { return { rating: 'low', value: request.opponents.length }; },
        });`,
        '1.2',
      ),
    );

    expect(
      host.call('rater', 'describeRolls', { rolls: [{ id: 'hit', type: 'damage', dice: '1d6' }] }, { locale: 'de' }),
    ).toEqual([{ id: 'hit', type: 'damage', text: '1d6 de' }]);
    expect(host.call('rater', 'difficulty', { party: [{ level: 1 }], opponents: [{}, {}] })).toEqual({
      rating: 'low',
      value: 2,
    });
  });

  it('offer options and validate a step through the optional hooks of API 1.3', () => {
    const host = createFakeHost();
    host.load(
      scriptBundle(
        'guide',
        `definePlugin({
          deriveStats() { return { values: {} }; },
          resolveRoll() { return null; },
          options(request) { return { entries: ['guide:class:' + request.step] }; },
          validateStep(request, host) { return request.character.entries.length ? [] : [{ code: 'missing', message: host.localize({ en: 'Missing', de: 'Fehlt' }) }]; },
        });`,
        '1.3',
      ),
    );
    const request = { workflow: 'create', step: 'class', character: { entries: [] } };

    expect(host.call('guide', 'options', request)).toEqual({ entries: ['guide:class:class'] });
    expect(host.call('guide', 'validateStep', request, { locale: 'de' })).toEqual([
      { code: 'missing', message: 'Fehlt' },
    ]);
  });

  it('read and describe a stat block through the optional hooks of API 1.4', () => {
    const host = createFakeHost();
    host.load(
      scriptBundle(
        'keeper',
        `definePlugin({
          deriveStats() { return { values: {} }; },
          resolveRoll() { return null; },
          readStatblock(request) { return request.data.broken ? [] : { hp: request.data.hp }; },
          describeStatblock(request, host) { return request.data.hp ? { summary: request.data.hp + ' ' + host.locale, facts: [], scores: [], sections: [], values: {} } : {}; },
        });`,
        '1.4',
      ),
    );

    expect(host.call('keeper', 'readStatblock', { name: 'Toad', data: { hp: 3 } })).toEqual({ hp: 3 });
    expect(host.call('keeper', 'describeStatblock', { data: { hp: 3 } }, { locale: 'de' })).toMatchObject({
      summary: '3 de',
    });
    expect(failureOf(() => host.call('keeper', 'readStatblock', { name: 'Toad', data: { broken: 1 } }))).toMatch(
      /^INVALID_RESULT: readStatblock/,
    );
    expect(failureOf(() => host.call('keeper', 'describeStatblock', { data: {} }))).toMatch(
      /^INVALID_RESULT: describeStatblock/,
    );
  });

  it('ask for the choices of a stat block through the optional hook of API 1.46', () => {
    const host = createFakeHost();
    host.load(scriptBundle('plain', passThrough, '1.46'));
    host.load(
      scriptBundle(
        'chooser',
        `definePlugin({
          deriveStats() { return { values: {} }; },
          resolveRoll() { return null; },
          statblockChoices(request) { return request.data.broken ? {} : [{ id: request.choices ? 'second' : 'first' }]; },
        });`,
        '1.46',
      ),
    );
    const request = { name: 'Toad', data: {} };

    expect(host.call('plain', 'statblockChoices', request)).toEqual([]);
    expect(host.call('chooser', 'statblockChoices', request)).toEqual([{ id: 'first' }]);
    expect(host.call('chooser', 'statblockChoices', { ...request, choices: {} })).toEqual([{ id: 'second' }]);
    expect(failureOf(() => host.call('chooser', 'statblockChoices', { name: 'Toad', data: { broken: 1 } }))).toBe(
      'INVALID_RESULT: statblockChoices must return an array.',
    );
  });

  it('apply the overrides of the play values to the derived stats', () => {
    const host = createFakeHost();
    host.load(
      scriptBundle(
        'sheet',
        `definePlugin({
          deriveStats() { return { values: { armor: 12, speed: 30 }, resources: { hitPoints: { max: 8, recharge: 'long-rest' } } }; },
          resolveRoll() { return null; },
        });`,
        '1.9',
      ),
    );

    expect(
      host.call('sheet', 'deriveStats', { play: { overrides: { armor: 15, 'hitPoints.max': 20, 'luck.max': 3 } } }),
    ).toEqual({
      values: { armor: 15, speed: 30, 'luck.max': 3 },
      resources: { hitPoints: { max: 20, recharge: 'long-rest' } },
    });
    expect(host.call('sheet', 'deriveStats', { play: {} })).toMatchObject({ values: { armor: 12 } });
  });

  it('reject a describeRolls result that is no array and a difficulty without rating', () => {
    const host = createFakeHost();
    host.load(
      scriptBundle(
        'broken',
        `definePlugin({
          deriveStats() { return { values: {} }; },
          resolveRoll() { return null; },
          describeRolls() { return { id: 'x' }; },
          difficulty() { return { value: 1 }; },
        });`,
        '1.2',
      ),
    );

    expect(failureOf(() => host.call('broken', 'describeRolls', {}))).toMatch(/^INVALID_RESULT: describeRolls/);
    expect(failureOf(() => host.call('broken', 'difficulty', {}))).toMatch(/^INVALID_RESULT: difficulty/);
  });

  it('hide Math.random and Date from plugins', () => {
    const host = createFakeHost();
    host.load(
      scriptBundle(
        'probe',
        `definePlugin({
          deriveStats() {
            let random = 0;
            try { Math.random(); } catch (error) { random = 1; }
            return { values: { dateHidden: typeof Date === 'undefined' ? 1 : 0, randomBlocked: random } };
          },
          resolveRoll() { return null; },
        });`,
      ),
    );

    expect(host.call('probe', 'deriveStats', {})).toEqual({ values: { dateHidden: 1, randomBlocked: 1 } });
  });

  it('roll the same dice for the same seed and mark the kept dice', () => {
    const roll = (seed: number) => createTestHostApi({ seed }).dice.roll('2d20kh1');

    expect(roll(1)).toEqual(roll(1));
    expect(roll(1).dice.filter((die) => die.kept)).toHaveLength(1);
    expect(roll(1).kept[0]).toBe(Math.max(...roll(1).rolls));
  });

  it('localize text with fallback to English', () => {
    const host = createTestHostApi({ locale: 'de-CH' });

    expect(host.localize({ en: 'Shield', de: 'Schild' })).toBe('Schild');
    expect(host.localize({ en: 'Shield' })).toBe('Shield');
    expect(host.localize({ en: 'Shield', de: 'Schild' }, 'en')).toBe('Shield');
    expect(host.locale).toBe('de-CH');
  });

  it('give a plugin its own entries and null for an unknown id', () => {
    const host = createFakeHost();
    const reader = `definePlugin({ deriveStats(_, host) { const entry = host.entries.get('x:item:a'); return { values: { found: entry ? entry.data.n : 0, missing: host.entries.get('x:item:b') === null ? 1 : 0 } }; }, resolveRoll() { return null; } });`;
    const first = scriptBundle('first', reader);
    const second = scriptBundle('second', reader);
    host.load({ ...first, pack: { entries: [{ id: 'x:item:a', type: 'item', name: { en: 'A' }, data: { n: 1 } }] } });
    host.load({ ...second, pack: { entries: [{ id: 'x:item:a', type: 'item', name: { en: 'A' }, data: { n: 2 } }] } });

    expect(host.call('first', 'deriveStats', {})).toEqual({ values: { found: 1, missing: 1 } });
    expect(host.call('second', 'deriveStats', {})).toEqual({ values: { found: 2, missing: 1 } });
  });
});
