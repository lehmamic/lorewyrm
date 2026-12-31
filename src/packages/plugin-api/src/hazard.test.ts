import { describe, expect, it } from 'vitest';

import { hazardAnswerErrors } from './hazard.ts';
import { verifyPluginContract } from './testing/index.ts';
import { scriptBundle } from './testing/repository.ts';
import type { GoldenCase, Hazards } from './v1/schema-types.ts';

const hazards: Hazards = { entryTypes: ['snare'] };

describe('hazardAnswerErrors', () => {
  it('accepts an answer without levels and one whose level lies in a range', () => {
    expect(hazardAnswerErrors(hazards, {})).toEqual([]);
    expect(
      hazardAnswerErrors(hazards, {
        level: 5,
        levels: [
          { min: 1, max: 4 },
          { min: 5, max: 9 },
        ],
      }),
    ).toEqual([]);
  });

  it.each([
    [{ level: 1, levels: [{ min: 4, max: 1 }] }, 'ends before it starts'],
    [
      {
        level: 1,
        levels: [
          { min: 1, max: 4 },
          { min: 4, max: 9 },
        ],
      },
      'overlaps',
    ],
    [{ levels: [{ min: 1, max: 4 }] }, 'no level'],
    [{ level: 7, levels: [{ min: 1, max: 4 }] }, 'lies in none'],
  ])('refuses %j', (answer, message) => {
    expect(hazardAnswerErrors(hazards, answer).join(' ')).toContain(message);
  });

  it('refuses an answer without hazards in the pack', () => {
    expect(hazardAnswerErrors(undefined, {})).toEqual([expect.stringContaining('Declare pack.hazards')]);
  });
});

describe('verifyPluginContract', () => {
  const hook =
    'definePlugin({ deriveStats: () => ({ values: {} }), resolveRoll: () => ({ dice: [] }), hazard: () => ({}) });';
  const bundle = (declared: boolean) => {
    const built = scriptBundle('snares', hook, '1.63');
    return declared ? { ...built, pack: { ...built.pack, hazards } } : built;
  };
  const golden: GoldenCase = {
    name: 'a snare',
    operation: 'hazard',
    seed: 0,
    input: { entry: 'snares:snare:pit', name: 'Pit', type: 'snare', party: [] },
    expected: {},
  };
  const problemsOf = (declared: boolean, cases: GoldenCase[]) =>
    verifyPluginContract(bundle(declared), cases).filter((failure) => failure.includes('hazard'));

  it('asks for a golden case when the pack declares hazards and the plugin has the hook', () => {
    expect(problemsOf(true, [])).toEqual([expect.stringContaining('add a golden case of hazard')]);
    expect(problemsOf(true, [golden])).toEqual([]);
  });

  it('refuses the hook without hazards in the pack', () => {
    expect(problemsOf(false, [])).toEqual([expect.stringContaining('Declare pack.hazards')]);
  });
});
