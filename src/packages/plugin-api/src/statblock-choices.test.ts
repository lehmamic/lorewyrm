import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { settleStatblockChoices, type StatblockPicks, withStatblockChoices } from './statblock-choices.ts';

type Case = {
  name: string;
  // A choice with `after` is only offered once that option is picked.
  choices: { id: string; count: number; options: string[]; after?: { choice: string; option: string } }[];
  picks: StatblockPicks;
  expected: { offered: string[]; choices: StatblockPicks };
};

const cases = JSON.parse(
  readFileSync(new URL('../fixtures/statblock-choice-cases.json', import.meta.url), 'utf8'),
) as Case[];

function offers({ choices }: Case, picks: StatblockPicks) {
  return choices
    .filter(({ after }) => !after || picks[after.choice]?.options?.includes(after.option))
    .map(({ id, count, options }) => ({
      id,
      type: 'pick' as const,
      label: { en: id },
      count,
      options: options.map((option) => ({ id: option, label: { en: option } })),
    }));
}

describe('settleStatblockChoices', () => {
  it.each(cases.map((testCase) => [testCase.name, testCase] as const))('%s', async (_, testCase) => {
    const settled = await settleStatblockChoices((picks) => offers(testCase, picks), testCase.picks);

    expect({ offered: settled.offered.map(({ id }) => id), choices: settled.choices }).toEqual(testCase.expected);
  });

  it('waits for an answer that comes later', async () => {
    const settled = await settleStatblockChoices(() => Promise.resolve([]), { knack: { options: ['hide'] } });

    expect(settled).toEqual({ offered: [], choices: {} });
  });
});

describe('withStatblockChoices', () => {
  it('names the picks only when something is picked', () => {
    const entry = { name: 'Toad' };
    const choices = { knack: { options: ['hide'] } };

    expect(withStatblockChoices(entry, choices)).toEqual({ name: 'Toad', choices });
    expect(withStatblockChoices({ ...entry, choices }, {})).toStrictEqual(entry);
  });
});
