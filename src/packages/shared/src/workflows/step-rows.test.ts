import { describe, expect, it } from 'vitest';

import type { CharacterDraft, Choice, Entry, WorkflowStep } from '@lorewyrm/plugin-api';

import type { OfferedChoice } from '../features/offered-choices';
import { stepRows } from './step-rows';

const step: WorkflowStep = { id: 'class', kind: 'select-entry', label: { en: 'Class' } };
const spells: WorkflowStep = { id: 'spells', kind: 'choices', label: { en: 'Spells' } };
const entry = (id: string): Entry => ({ id, type: id.split(':')[1]!, name: { en: id } });
const entries = [
  'demo:class:mage',
  'demo:feature:casting',
  'demo:feature:study',
  'demo:feature:extra',
  'demo:feat:tough',
].map(entry);
const find = (id: string) => entries.find((candidate) => candidate.id === id) ?? null;
const pick = (id: string, feature?: string): Choice => ({
  id,
  type: 'pick',
  count: 1,
  from: { types: ['feat'] },
  ...(feature && { feature }),
});
const skills = { key: 'demo:class:mage#skills', choice: pick('skills') };
const languages = { key: 'create#languages', choice: pick('languages') };
const gift = { key: 'demo:class:mage#gift', choice: pick('gift', 'demo:feature:study') };
const nested = { key: 'demo:feat:tough#more', choice: pick('more') };
const cantrips: OfferedChoice = {
  key: 'demo:class:mage#cantrips',
  choice: pick('cantrips', 'demo:feature:casting'),
  step: spells,
};
const tool: OfferedChoice = { key: 'demo:class:mage#tool', choice: pick('tool'), step: spells };

const character = (choices: CharacterDraft['choices'] = {}): CharacterDraft => ({
  systemId: 'demo',
  values: {},
  choices,
  entries: [{ id: 'demo:class:mage' }],
});

const content = {
  step,
  entryId: 'demo:class:mage',
  featureIds: ['demo:feature:casting', 'demo:feature:study', 'demo:feature:extra'],
  offered: [cantrips, tool],
  character: character(),
  find,
};

const shape = ({ rows }: ReturnType<typeof stepRows>) =>
  rows.map(({ id, choices }) => [id, choices.map(({ key }) => key)]);

describe('what stands below the rows of a step of choices', () => {
  const grant = (id: string, hasRole: boolean) => ({
    id,
    label: id,
    origin: 'Mage',
    type: 'feat',
    sources: ['demo:class:mage'],
    hasRole,
  });
  const fixed = [grant('demo:feat:tough', true), grant('demo:feature:extra', false)];
  const learned = {
    ...cantrips,
    choice: { ...pick('cantrips', 'demo:feature:casting'), grantAs: 'cantrip', list: 'cantrips' },
  };
  const asked = { ...content, step: spells, entryId: null, featureIds: [], offered: [], choices: [learned], fixed };
  const below = (more: object = {}) => stepRows({ ...asked, ...more }).below.map(({ id }) => id);

  it('is what comes in a role, for a list at a feature that gives one', () => {
    expect(below()).toEqual(['demo:feat:tough']);
    expect(below({ choices: [cantrips] })).toEqual([]);
    expect(below({ choices: [{ ...learned, choice: { ...pick('skills'), grantAs: 'cantrip' } }, gift] })).toEqual([]);
  });

  it('is nothing in a step with gains, each gain keeps its row', () => {
    const gains = { featureIds: ['demo:feature:extra'], hasGains: true };

    expect(below(gains)).toEqual([]);
    expect(shape(stepRows({ ...asked, ...gains })).map(([id]) => id)).toContain('demo:feature:extra');
  });
});

describe('stepRows', () => {
  it('puts each choice at its feature, those of the entry before and others after them', () => {
    const rows = stepRows({ ...content, choices: [languages, gift, skills] });

    expect(shape(rows)).toEqual([
      [skills.key, [skills.key]],
      ['demo:feature:casting', []],
      ['demo:feature:study', [gift.key]],
      ['demo:feature:extra', []],
      [languages.key, [languages.key]],
    ]);
    expect(rows.rows[1]!.elsewhere).toEqual([cantrips]);
    expect(rows.entryElsewhere).toEqual([tool]);
    expect(rows.loose).toEqual([]);
  });

  it('keeps the choices of an entry before the features when a book replaces its stored id', () => {
    const rows = stepRows({
      ...content,
      choices: [skills],
      entryId: 'srd:class:mage',
      character: { ...character(), entries: [{ id: 'srd:class:mage' }] },
      find: (id) => find(id === 'srd:class:mage' ? 'demo:class:mage' : id),
    });

    expect(rows.rows[0]!.id).toBe(skills.key);
  });

  it('keeps choices without a feature loose in a step of choices', () => {
    const rows = stepRows({ ...content, step: { ...step, kind: 'choices' }, choices: [skills, languages] });

    expect(rows.loose).toEqual([skills, languages]);
  });

  it('puts a picked entry with choices of its own below the row that picked it', () => {
    const rows = stepRows({
      ...content,
      choices: [gift, nested],
      character: character({ [gift.key]: { entries: ['demo:feat:tough'] } }),
    });

    expect(rows.rows.map(({ id }) => id)).toEqual([
      'demo:feature:casting',
      'demo:feature:study',
      'demo:feat:tough',
      'demo:feature:extra',
    ]);
  });

  it('does not lead to another step for a bonus that is handed out here', () => {
    const bonus = {
      key: 'demo:class:mage#bonus',
      choice: { id: 'bonus', type: 'assign' as const, targets: ['might'], patterns: [[1]] },
    };
    const base = { ...languages, bonuses: [bonus] };

    const rows = stepRows({ ...content, choices: [base], offered: [{ ...bonus, step: spells }, tool] });

    expect(rows.entryElsewhere).toEqual([tool]);
    expect(rows.rows.map(({ choices }) => choices)).toContainEqual([base]);
  });

  it('gives a feature that nothing lists a row at the end', () => {
    const rows = stepRows({ ...content, featureIds: [], choices: [nested] });

    expect(shape(rows)).toEqual([['demo:feat:tough', [nested.key]]]);
  });
});
