import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useReducer } from 'react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, Choice, Entry, OptionDescriptions, PluginPack } from '@lorewyrm/plugin-api';

import { PluginHostProvider } from '../../rule-engine/plugin-host-context';
import { Providers } from '../../test/render-app';
import { createTestPluginHost } from '../../test/test-plugin-host';
import { workflowDraftReducer } from '../workflow-draft';
import { ChoiceField } from './choice-field';

const pack: PluginPack = {
  entries: ['Arcana', 'History', 'Insight'].map((name) => ({
    id: `demo:skill:${name.toLowerCase()}`,
    type: 'skill',
    name: { en: name },
  })),
  values: {
    str: { label: { en: 'Strength' }, default: 1 },
    dex: { label: { en: 'Dexterity' }, default: 1 },
  },
};

function Harness({
  choice,
  initial,
  error,
  nested,
  extraEntries = [],
  onState,
}: {
  choice: Choice;
  initial?: Partial<CharacterDraft>;
  error?: string;
  nested?: Choice;
  extraEntries?: Entry[];
  onState: (character: CharacterDraft) => void;
}) {
  const [state, dispatch] = useReducer(workflowDraftReducer, {
    stepId: 'choices',
    name: '',
    character: { systemId: 'demo', values: { str: 1, dex: 1 }, choices: {}, entries: [], ...initial },
    startValues: { str: 1, dex: 1 },
  });
  onState(state.character);

  const shared = {
    character: state.character,
    pack: { ...pack, entries: [...pack.entries, ...extraEntries] },
    pluginId: 'demo@1.0.0',
    sheet: null,
    dispatch,
  };
  return (
    <>
      <ChoiceField open={{ key: 'create#test', choice }} error={error} {...shared} />
      {nested && state.character.choices['create#test'] && (
        <ChoiceField open={{ key: `create#${nested.id}`, choice: nested }} error={undefined} {...shared} />
      )}
    </>
  );
}

async function renderChoice(
  choice: Choice,
  {
    descriptions = {},
    ...options
  }: {
    initial?: Partial<CharacterDraft>;
    error?: string;
    nested?: Choice;
    extraEntries?: Entry[];
    descriptions?: OptionDescriptions;
  } = {},
) {
  let character!: CharacterDraft;
  const { container } = render(
    <Providers>
      <PluginHostProvider
        createPluginHost={() => createTestPluginHost({ describeOptions: () => Promise.resolve(descriptions) })}
      >
        <Harness choice={choice} {...options} onState={(next) => (character = next)} />
      </PluginHostProvider>
    </Providers>,
  );
  await screen.findByRole('group', { name: choice.label?.en ?? choice.id });
  await expectNoAxeViolations(container);

  return {
    user: userEvent.setup(),
    selection: (key = 'create#test') => character.choices[key],
    values: () => character.values,
  };
}

describe('ChoiceField', () => {
  it('lists the options under their headings with a counter each', async () => {
    const { user } = await renderChoice(
      { id: 'skills', type: 'pick', label: { en: 'Skills' }, count: 2, from: { types: ['skill'] } },
      {
        descriptions: {
          'demo:skill:insight': { subtitle: 'Wisdom', group: { order: 0, label: 'Cantrips' } },
          'demo:skill:history': { group: { order: 2, label: 'Level 2' } },
          'demo:skill:arcana': { group: { order: 1, label: 'Level 1' } },
        },
      },
    );

    const groups = await screen.findAllByRole('region', { name: /^Skills: / });
    expect(groups.map((group) => within(group).getByRole('heading').textContent)).toEqual([
      'Cantrips',
      'Level 1',
      'Level 2',
    ]);
    expect(within(groups[0]!).getByText('Wisdom')).toBeInTheDocument();
    await user.click(within(groups[1]!).getByRole('checkbox', { name: 'Arcana' }));
    expect(within(groups[1]!).getByText('1 chosen')).toBeInTheDocument();
    expect(within(groups[2]!).getByText('0 chosen')).toBeInTheDocument();
    expect(screen.getByText('1 of 2 chosen')).toBeInTheDocument();
  });

  it('picks several entries up to the limit', async () => {
    const { user, selection } = await renderChoice({
      id: 'skills',
      type: 'pick',
      label: { en: 'Skills' },
      count: 2,
      from: { types: ['skill'] },
    });

    await user.click(screen.getByRole('checkbox', { name: 'Arcana' }));
    await user.click(screen.getByRole('checkbox', { name: 'History' }));

    expect(screen.getByText('2 of 2 chosen')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Insight' })).toBeDisabled();
    expect(selection()).toEqual({ entries: ['demo:skill:arcana', 'demo:skill:history'] });
  });

  it('keeps showing a pick that is no longer offered so it can be removed', async () => {
    const { user, selection } = await renderChoice(
      { id: 'skills', type: 'pick', count: 2, from: { ids: ['demo:skill:arcana'] } },
      { initial: { choices: { 'create#test': { entries: ['demo:skill:insight'] } } } },
    );

    await user.click(screen.getByRole('checkbox', { name: 'Insight' }));

    expect(selection()).toBeUndefined();
  });

  it('lets a pick go that something else grants too', async () => {
    const acolyte: Entry = {
      id: 'demo:background:acolyte',
      type: 'background',
      name: { en: 'Acolyte' },
      grants: [{ type: 'entry', entry: 'demo:skill:insight', as: 'proficiency' }],
    };
    const { user, selection } = await renderChoice(
      { id: 'skills', type: 'pick', count: 2, from: { types: ['skill'] }, grantAs: 'proficiency' },
      {
        extraEntries: [acolyte],
        initial: {
          entries: [{ id: acolyte.id }],
          choices: { 'create#test': { entries: ['demo:skill:arcana', 'demo:skill:insight'] } },
        },
      },
    );
    expect(screen.getByRole('checkbox', { name: 'History' })).toBeDisabled();

    await user.click(screen.getByRole('checkbox', { name: 'Insight' }));
    expect(screen.queryByRole('checkbox', { name: 'Insight' })).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Insight From Acolyte' })).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: 'History' }));

    expect(selection()).toEqual({ entries: ['demo:skill:arcana', 'demo:skill:history'] });
  });

  it('picks one option and shows why a step was refused', async () => {
    const { user, selection } = await renderChoice(
      {
        id: 'length',
        type: 'pick',
        count: 1,
        options: [
          { id: 'short', label: { en: 'Short rest' } },
          { id: 'long', label: { en: 'Long rest' } },
        ],
      },
      { error: 'Choose how long you rest.' },
    );

    expect(screen.getByRole('group', { name: 'length' })).toHaveAccessibleDescription('Choose how long you rest.');
    await user.click(screen.getByRole('radio', { name: 'Long rest' }));

    expect(selection()).toEqual({ options: ['long'] });
  });

  it('assigns the numbers of a pattern to targets', async () => {
    const { user, selection, values } = await renderChoice({
      id: 'scores',
      type: 'assign',
      targets: ['str', 'dex'],
      patterns: [
        [2, 1],
        [1, 1],
      ],
    });

    await user.click(screen.getByRole('combobox', { name: 'Strength' }));
    await user.click(screen.getByRole('option', { name: '+2' }));
    await user.click(screen.getByRole('combobox', { name: 'Dexterity' }));
    expect(screen.queryByRole('option', { name: '+2' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('option', { name: '+1' }));

    expect(selection()).toEqual({ assign: { str: 2, dex: 1 } });
    expect(values()).toEqual({ str: 1, dex: 1 });

    await user.click(screen.getByRole('radio', { name: '+1 / +1' }));
    expect(selection()).toBeUndefined();
  });

  it('rolls in order and writes the values', async () => {
    const { user, selection, values } = await renderChoice({
      id: 'scores',
      type: 'roll',
      dice: '1d1',
      targets: ['str', 'dex'],
    });

    await user.click(screen.getByRole('button', { name: 'Roll 1d1' }));

    expect(selection()).toEqual({ rolls: [1, 1], assign: { str: 1, dex: 1 } });
    expect(values()).toEqual({ str: 1, dex: 1 });
    expect(screen.getByRole('button', { name: 'Roll 1d1 again' })).toBeInTheDocument();
  });

  it('rolls and lets the player arrange the results', async () => {
    const { user, selection, values } = await renderChoice({
      id: 'scores',
      type: 'roll',
      dice: '1d1+7',
      targets: ['str', 'dex'],
      arrange: 'free',
    });

    await user.click(screen.getByRole('button', { name: 'Roll 1d1+7' }));
    await user.click(screen.getByRole('combobox', { name: 'Dexterity' }));
    await user.click(screen.getByRole('option', { name: '8' }));

    expect(selection()).toEqual({ rolls: [8, 8], assign: { dex: 8 } });
    expect(values()).toEqual({ str: 1, dex: 8 });
  });

  it('rolls on a table and allows a pick instead', async () => {
    const { user, selection } = await renderChoice({
      id: 'background',
      type: 'table',
      dice: ['1d1'],
      allowPick: true,
      rows: [
        { when: [1], result: { id: 'forager', label: { en: 'Forager' } } },
        { when: [2], result: { id: 'herder', label: { en: 'Herder' } } },
      ],
    });

    await user.click(screen.getByRole('button', { name: 'Roll 1d1' }));
    expect(screen.getByText('Rolled 1: Forager')).toBeInTheDocument();
    expect(selection()).toEqual({ rolls: [1], options: ['forager'] });

    await user.click(screen.getByRole('combobox', { name: 'Or pick a result' }));
    await user.click(screen.getByRole('option', { name: 'Herder' }));
    expect(selection()).toEqual({ options: ['herder'] });
  });

  it('spends points and stops at the budget', async () => {
    const { user, selection, values } = await renderChoice({
      id: 'points',
      type: 'budget',
      budget: 5,
      items: [
        { target: 'str', min: 1, costs: [0, 2, 5] },
        { target: 'dex', min: 1, costs: [0, 4] },
      ],
    });

    await user.click(screen.getByRole('button', { name: 'Increase Strength' }));

    expect(selection()).toEqual({ spend: { str: 2 } });
    expect(values()).toEqual({ str: 2, dex: 1 });
    expect(screen.getByText('3 of 5 points left')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Increase Dexterity' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Increase Strength' }));
    expect(screen.getByText('0 of 5 points left')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Decrease Strength' }));
    await user.click(screen.getByRole('button', { name: 'Decrease Strength' }));
    expect(selection()).toBeUndefined();
    expect(values()).toEqual({ str: 1, dex: 1 });
    expect(within(document.body).getByText('5 of 5 points left')).toBeInTheDocument();
  });

  it('leaves a value above its cost table alone when another one is raised', async () => {
    const { user, selection, values } = await renderChoice(
      {
        id: 'points',
        type: 'budget',
        budget: 5,
        items: [
          { target: 'str', min: 1, costs: [0, 2] },
          { target: 'dex', min: 1, costs: [0, 4] },
        ],
      },
      { initial: { values: { str: 6, dex: 1 } } },
    );

    expect(screen.getByRole('button', { name: 'Increase Strength' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Decrease Strength' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Increase Dexterity' }));

    expect(selection()).toEqual({ spend: { dex: 4 } });
    expect(values()).toEqual({ str: 6, dex: 2 });
    expect(screen.getByText('1 of 5 points left')).toBeInTheDocument();
  });

  it.each([
    ['inside', { str: 2, dex: 2 }],
    ['above', { str: 9, dex: 12 }],
  ])('starts a point buy from the start values when the old scores are %s its cost table', async (_, old) => {
    const points: Choice = {
      id: 'points',
      type: 'budget',
      label: { en: 'Points' },
      budget: 9,
      items: [
        { target: 'str', min: 1, costs: [0, 2, 5] },
        { target: 'dex', min: 1, costs: [0, 4] },
      ],
    };
    const { user, selection, values } = await renderChoice(
      {
        id: 'method',
        type: 'pick',
        count: 1,
        options: [{ id: 'buy', label: { en: 'Buy' }, grants: [{ type: 'choice', choice: points }] }],
      },
      { initial: { values: old }, nested: points },
    );

    await user.click(screen.getByRole('radio', { name: 'Buy' }));
    expect(values()).toEqual({ str: 1, dex: 1 });

    await user.click(screen.getByRole('button', { name: 'Increase Strength' }));
    await user.click(screen.getByRole('button', { name: 'Increase Strength' }));
    await user.click(screen.getByRole('button', { name: 'Increase Dexterity' }));

    expect(selection('create#points')).toEqual({ spend: { str: 5, dex: 4 } });
    expect(values()).toEqual({ str: 3, dex: 2 });
    expect(screen.getByText('0 of 9 points left')).toBeInTheDocument();
  });

  it('names the entry a choice comes from', async () => {
    const choice: Choice = {
      id: 'languages',
      label: { en: 'Languages' },
      type: 'pick',
      count: 1,
      from: { types: ['skill'] },
    };
    const character: CharacterDraft = { systemId: 'demo', values: {}, choices: {}, entries: [] };
    render(
      <Providers>
        <PluginHostProvider createPluginHost={() => createTestPluginHost()}>
          <ChoiceField
            open={{ key: 'demo:skill:arcana#languages', choice }}
            error={undefined}
            character={character}
            pack={pack}
            pluginId="demo@1.0.0"
            sheet={null}
            dispatch={() => undefined}
          />
        </PluginHostProvider>
      </Providers>,
    );

    expect(
      within(await screen.findByRole('group', { name: 'Languages' })).getByText('From Arcana'),
    ).toBeInTheDocument();
  });
});
