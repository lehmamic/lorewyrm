import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useReducer } from 'react';
import { RelayEnvironmentProvider } from 'react-relay';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, Choice, ChoiceState, Entry, OptionDescriptions, PluginPack } from '@lorewyrm/plugin-api';

import { type CompendiumPeek, CompendiumPeekContext } from '../../compendium/compendium-peek-context';
import { createRelayEnvironment } from '../../relay/create-relay-environment';
import { PluginHostProvider } from '../../rule-engine/plugin-host-context';
import { createFixtureApi } from '../../test/api-fixtures';
import { Providers } from '../../test/render-app';
import { createTestPluginHost } from '../../test/test-plugin-host';
import { workflowDraftReducer } from '../workflow-draft';
import { ChoiceField } from './choice-field';
import type { NewPicksLimit } from './choice-props';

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
  state: choiceState,
  nested,
  newPicks,
  lockedPicks,
  extraEntries = [],
  onState,
}: {
  choice: Choice;
  initial?: Partial<CharacterDraft>;
  error?: string;
  state?: ChoiceState;
  nested?: Choice;
  newPicks?: NewPicksLimit;
  lockedPicks?: readonly string[];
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
      <ChoiceField
        open={{ key: 'create#test', choice }}
        state={choiceState}
        error={error}
        newPicks={newPicks}
        lockedPicks={lockedPicks}
        {...shared}
      />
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
    peek = null,
    ...options
  }: {
    initial?: Partial<CharacterDraft>;
    error?: string;
    state?: ChoiceState;
    nested?: Choice;
    newPicks?: NewPicksLimit;
    lockedPicks?: readonly string[];
    extraEntries?: Entry[];
    descriptions?: OptionDescriptions;
    peek?: CompendiumPeek | null;
  } = {},
) {
  let character!: CharacterDraft;
  const { container } = render(
    <Providers>
      <PluginHostProvider
        createPluginHost={() => createTestPluginHost({ describeOptions: () => Promise.resolve(descriptions) })}
      >
        <RelayEnvironmentProvider environment={createRelayEnvironment(createFixtureApi())}>
          <CompendiumPeekContext value={peek}>
            <Harness choice={choice} {...options} onState={(next) => (character = next)} />
          </CompendiumPeekContext>
        </RelayEnvironmentProvider>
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

const acolyte: Entry = {
  id: 'demo:background:acolyte',
  type: 'background',
  name: { en: 'Acolyte' },
  grants: [{ type: 'entry', entry: 'demo:skill:insight', as: 'proficiency' }],
};
const acolyteStart = { extraEntries: [acolyte], initial: { entries: [{ id: acolyte.id }] } };

const oneFeat: Choice = { id: 'feat', type: 'pick', count: 1, from: { types: ['skill'] }, grantAs: 'proficiency' };

describe('ChoiceField', () => {
  it('explains a fixed option without a text by the entry it stands for', async () => {
    const lore: Entry = { id: 'demo:skill:lore', type: 'skill', name: { en: 'Lore' }, summary: { en: 'Old tales.' } };
    await renderChoice(
      {
        id: 'gift',
        type: 'pick',
        count: 1,
        options: [{ id: 'lore', label: { en: 'Lore' }, grants: [{ type: 'entry', entry: lore.id }] }],
      },
      { extraEntries: [lore] },
    );

    expect(screen.getByRole('radio', { name: 'Lore' })).toHaveAccessibleDescription('Old tales.');
  });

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

    const insight = screen.getByRole('checkbox', { name: 'Insight' });
    expect(insight).toHaveAccessibleDescription('You also get this from Acolyte');
    await user.click(insight);
    expect(insight).toHaveAttribute('aria-disabled', 'true');
    expect(insight).toHaveAccessibleDescription('You already have this from Acolyte');
    expect(screen.queryByRole('list', { name: 'Already yours' })).not.toBeInTheDocument();
    await user.click(insight);
    await user.click(screen.getByRole('checkbox', { name: 'History' }));

    expect(selection()).toEqual({ entries: ['demo:skill:arcana', 'demo:skill:history'] });
  });

  it('offers a pick of one again that something else grants already', async () => {
    const { user, selection } = await renderChoice(oneFeat, acolyteStart);
    const insight = screen.getByRole('radio', { name: 'Insight' });
    expect(insight).toHaveAccessibleDescription('You already have this from Acolyte');

    await user.click(insight);
    expect(insight).toHaveAccessibleDescription('You also get this from Acolyte');

    expect(selection()).toEqual({ entries: ['demo:skill:insight'] });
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

  it.each([1, 2])('leads to the entries of an option that is named by them in a pick of %i', async (count) => {
    const open = vi.fn();
    const grant = (name: string, quantity = 1) => ({ type: 'entry' as const, entry: `demo:skill:${name}`, quantity });
    const { user } = await renderChoice(
      {
        id: 'pack',
        type: 'pick',
        count,
        options: [
          { id: 'two', label: { en: 'Arcana ×2' }, grants: [grant('arcana', 2)] },
          { id: 'both', label: { en: 'History, Insight' }, grants: [grant('history'), grant('insight')] },
        ],
      },
      { peek: { campaignId: null, open } },
    );

    await user.click(screen.getByRole('button', { name: 'More about it: Arcana ×2' }));
    await user.click(screen.getByRole('button', { name: 'Details of Arcana ×2' }));
    expect(open).toHaveBeenLastCalledWith('demo:skill:arcana');
    await user.click(screen.getByRole('button', { name: 'History' }));
    expect(open).toHaveBeenLastCalledWith('demo:skill:history');
    await user.click(screen.getByRole('button', { name: 'Insight' }));
    expect(open).toHaveBeenLastCalledWith('demo:skill:insight');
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

  it('keeps the shown distribution while numbers are cleared that also fit another one', async () => {
    const { user, selection } = await renderChoice(
      {
        id: 'scores',
        type: 'assign',
        targets: ['str', 'dex'],
        patterns: [
          [2, 1],
          [1, 1],
        ],
      },
      { initial: { choices: { 'create#test': { assign: { str: 1, dex: 1 } } } } },
    );

    await user.click(screen.getByRole('combobox', { name: 'Strength' }));
    await user.click(screen.getByRole('option', { name: 'Not assigned' }));

    expect(selection()).toEqual({ assign: { dex: 1 } });
    expect(screen.getByRole('radio', { name: '+1 / +1' })).toBeChecked();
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

    await user.click(screen.getByRole('radio', { name: 'Herder' }));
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

const skills: Choice = { id: 'skills', type: 'pick', label: { en: 'Skills' }, count: 2, from: { types: ['skill'] } };

const weapons: Choice = {
  id: 'weapon',
  type: 'pick',
  label: { en: 'Weapon' },
  description: { en: 'Static explanation' },
  count: 1,
  options: [
    { id: 'axe', label: { en: 'Axe' }, description: { en: 'Static text' } },
    { id: 'bow', label: { en: 'Bow' }, description: { en: 'Shoots' } },
    { id: 'rope', label: { en: 'Rope' } },
  ],
};

const omens: Extract<Choice, { type: 'table' }> = {
  id: 'omen',
  type: 'table',
  dice: ['1d1+1'],
  rows: [
    { when: [1], result: { id: 'forager', label: { en: 'Forager' } } },
    { when: [2], result: { id: 'herder', label: { en: 'Herder' } } },
  ],
};

const focused = () => document.activeElement as HTMLElement;

const cursed = { confirm: { title: 'Take the curse?', description: 'It stays.' } };

describe('ChoiceField with a state', () => {
  it('explains the choice and locks entries the moment the limit is reached', async () => {
    const { user, selection } = await renderChoice(skills, {
      state: {
        description: 'Pick what you practised.',
        limits: [{ options: ['demo:skill:arcana', 'demo:skill:history'], max: 1, reason: 'Only one book skill.' }],
        owned: [{ id: 'demo:skill:insight', label: 'Insight', origin: 'Hermit', description: 'From level 1' }],
      },
    });
    expect(screen.getByRole('group', { name: 'Skills' })).toHaveAccessibleDescription('Pick what you practised.');
    const insight = screen.getByRole('checkbox', { name: 'Insight' });
    expect(insight).toHaveAttribute('aria-disabled', 'true');
    expect(insight).toHaveAccessibleDescription('From level 1 You already have this from Hermit');
    expect(screen.queryByRole('list', { name: 'Already yours' })).not.toBeInTheDocument();
    const history = screen.getByRole('checkbox', { name: 'History' });
    expect(history).not.toHaveAttribute('aria-disabled');

    await user.click(screen.getByRole('checkbox', { name: 'Arcana' }));
    expect(history).toHaveAttribute('aria-disabled', 'true');
    expect(history).toHaveAccessibleDescription('Only one book skill.');
    await user.click(history);
    expect(selection()).toEqual({ entries: ['demo:skill:arcana'] });

    await user.click(screen.getByRole('checkbox', { name: 'Arcana' }));
    expect(history).not.toHaveAttribute('aria-disabled');
  });

  it('asks before a pick of several and not before removing it', async () => {
    const { user, selection } = await renderChoice(skills, {
      state: { options: { 'demo:skill:arcana': cursed } },
    });
    const arcana = screen.getByRole('checkbox', { name: 'Arcana' });

    await user.click(arcana);
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel' }));
    expect(selection()).toBeUndefined();
    await waitFor(() => expect(arcana).toHaveFocus());

    await user.keyboard(' ');
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Choose' }));
    expect(selection()).toEqual({ entries: ['demo:skill:arcana'] });

    await user.click(arcana);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(selection()).toBeUndefined();
  });

  it('shows texts, groups and locks on cards and lets a pick of one change', async () => {
    const { user, selection } = await renderChoice(weapons, {
      state: {
        options: { axe: { group: { order: 0, label: 'Blades' } }, bow: cursed },
        limits: [
          { options: ['axe', 'bow'], max: 1, reason: 'One weapon only.' },
          { options: ['rope'], max: 0, reason: 'No rope for you.' },
        ],
      },
    });
    expect(screen.getByText('Static explanation')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Axe' })).toHaveAccessibleDescription('Static text');
    expect(screen.getByRole('region', { name: 'Weapon: Blades' })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Rope' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Not available (1)' }));
    const rope = screen.getByRole('radio', { name: 'Rope' });
    expect(rope).toHaveAccessibleDescription('No rope for you.');

    await user.click(rope);
    expect(selection()).toBeUndefined();
    await user.click(screen.getByRole('radio', { name: 'Axe' }));
    await user.click(screen.getByRole('radio', { name: 'Bow' }));
    expect(screen.getByRole('alertdialog', { name: 'Take the curse?' })).toHaveAccessibleDescription('It stays.');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(selection()).toEqual({ options: ['axe'] });
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Bow' })).toHaveFocus());

    await user.click(screen.getByRole('radio', { name: 'Bow' }));
    await user.click(screen.getByRole('button', { name: 'Choose' }));
    expect(selection()).toEqual({ options: ['bow'] });
  });

  it('shows table results as cards once one has something to say', async () => {
    const { user, selection } = await renderChoice(
      {
        id: 'background',
        type: 'table',
        dice: ['1d1'],
        allowPick: true,
        rows: [
          { when: [1], result: { id: 'forager', label: { en: 'Forager' }, description: { en: 'Finds food' } } },
          { when: [2], result: { id: 'herder', label: { en: 'Herder' } } },
        ],
      },
      { state: { limits: [{ options: ['herder'], max: 0, reason: 'No herds here.' }] } },
    );

    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Not available (1)' }));
    expect(screen.getByRole('radio', { name: 'Herder' })).toHaveAccessibleDescription('No herds here.');
    await user.click(screen.getByRole('radio', { name: 'Forager' }));
    expect(selection()).toEqual({ options: ['forager'] });
  });

  it('locks in a pick of one what the plugin says is owned, unless it can be taken again', async () => {
    const owned = (repeatable: boolean) => ({
      id: `demo:skill:${repeatable ? 'history' : 'insight'}`,
      label: 'Owned',
      origin: 'Hermit',
      repeatable,
    });
    const { user, selection } = await renderChoice(oneFeat, {
      ...acolyteStart,
      state: { owned: [owned(false), owned(true)] },
    });
    const insight = screen.getByRole('radio', { name: 'Insight' });
    expect(insight).toHaveAccessibleDescription('You already have this from Hermit');
    expect(insight).toHaveAttribute('aria-disabled', 'true');
    await user.click(insight);
    expect(selection()).toBeUndefined();

    const history = screen.getByRole('radio', { name: 'History' });
    expect(history).toHaveAccessibleDescription('You already have this from Hermit');
    expect(history).not.toHaveAttribute('aria-disabled');
    await user.click(history);
    expect(selection()).toEqual({ entries: ['demo:skill:history'] });
    expect(history).toHaveAccessibleDescription('You also get this from Hermit');
  });

  it('lists what is owned but not offered above the choice', async () => {
    await renderChoice(oneFeat, {
      state: { owned: [{ id: 'lamp-care', label: 'Lamp care', origin: 'Warden' }] },
    });

    const list = screen.getByRole('list', { name: 'Already yours' });
    expect(list).toHaveTextContent('Lamp careOrigin: Warden');
    expect(list).toHaveAccessibleDescription('These do not count towards what you choose here.');
  });

  it.each([true, false])('does not choose a locked result of a roll, with allowPick %s', async (allowPick) => {
    const { user, selection } = await renderChoice(
      { ...omens, allowPick },
      { state: { limits: [{ options: ['herder'], max: 0, reason: 'No herds here.' }] } },
    );

    await user.click(screen.getByRole('button', { name: 'Roll 1d1+1' }));

    expect(selection()).toEqual({ rolls: [2], options: [] });
    expect(screen.getByRole('status')).toHaveTextContent('Rolled 2: Herder is not chosen. No herds here.');
  });

  it('rolls from one result of an exclusive limit to the other', async () => {
    const { user, selection } = await renderChoice(
      { ...omens, allowPick: true },
      { state: { limits: [{ options: ['forager', 'herder'], max: 1, reason: 'One of them only.' }] } },
    );
    await user.click(screen.getByRole('radio', { name: 'Forager' }));

    await user.click(screen.getByRole('button', { name: 'Roll 1d1+1' }));
    expect(selection()).toEqual({ rolls: [2], options: ['herder'] });
    await user.click(screen.getByRole('button', { name: 'Roll 1d1+1 again' }));
    expect(selection()).toEqual({ rolls: [2], options: ['herder'] });
    expect(screen.getByRole('status')).toHaveTextContent('Rolled 2: Herder');
  });

  it('says so when a roll hits no row', async () => {
    const { user, selection } = await renderChoice({ ...omens, dice: ['1d1+8'] });

    await user.click(screen.getByRole('button', { name: 'Roll 1d1+8' }));

    expect(selection()).toEqual({ rolls: [9], options: [] });
    expect(screen.getByRole('status')).toHaveTextContent('Rolled 9: no result');
  });

  it('locks an assign target and keeps it focusable', async () => {
    const { user, selection } = await renderChoice(
      { id: 'scores', type: 'assign', targets: ['str', 'dex'], patterns: [[2, 1]] },
      {
        state: {
          options: { str: { description: 'Raw power', ...cursed } },
          limits: [{ options: ['str', 'dex'], max: 1, reason: 'Raise only one.' }],
        },
      },
    );
    const strength = screen.getByRole('combobox', { name: 'Strength' });
    expect(strength).toHaveAccessibleDescription('Raw power');

    await user.click(strength);
    await user.click(screen.getByRole('option', { name: '+2' }));
    await user.click(screen.getByRole('button', { name: 'Choose' }));
    expect(selection()).toEqual({ assign: { str: 2 } });

    const dexterity = screen.getByRole('combobox', { name: 'Dexterity' });
    expect(dexterity).toHaveAccessibleDescription('Raise only one.');
    expect(dexterity).toBeEnabled();
    await user.click(dexterity);
    expect(screen.getAllByRole('option')).toHaveLength(1);
  });

  it('groups the targets of a roll and asks before the first assignment', async () => {
    const { user, selection } = await renderChoice(
      { id: 'scores', type: 'roll', dice: '1d1+7', targets: ['str', 'dex'], arrange: 'free' },
      {
        state: {
          options: {
            str: { group: { order: 0, label: 'Body' }, ...cursed },
            dex: { group: { order: 1, label: 'Grace' } },
          },
        },
      },
    );

    await user.click(screen.getByRole('button', { name: 'Roll 1d1+7' }));
    expect(screen.getByRole('region', { name: 'scores: Grace' })).toBeInTheDocument();
    await user.click(screen.getByRole('combobox', { name: 'Strength' }));
    await user.click(screen.getByRole('option', { name: '8' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(selection()).toEqual({ rolls: [8, 8], assign: {} });
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Strength' })).toHaveFocus());
  });

  it('does not raise a locked budget target and lowers a spent one freely', async () => {
    const { user, selection } = await renderChoice(
      {
        id: 'points',
        type: 'budget',
        budget: 9,
        items: [
          { target: 'str', min: 1, costs: [0, 2, 5] },
          { target: 'dex', min: 1, costs: [0, 4] },
        ],
      },
      {
        state: {
          options: { str: cursed },
          limits: [{ options: ['str', 'dex'], max: 1, reason: 'Train only one.' }],
        },
      },
    );

    await user.click(screen.getByRole('button', { name: 'Increase Strength' }));
    await user.click(screen.getByRole('button', { name: 'Choose' }));
    expect(screen.getByRole('button', { name: 'Increase Dexterity' })).toBeDisabled();
    expect(screen.getByRole('spinbutton', { name: 'Dexterity' })).toHaveAccessibleDescription(
      'Train only one. Points spent: 0',
    );

    await user.click(screen.getByRole('button', { name: 'Increase Strength' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Decrease Strength' }));
    await user.click(screen.getByRole('button', { name: 'Decrease Strength' }));
    expect(selection()).toBeUndefined();
    expect(screen.getByRole('button', { name: 'Increase Dexterity' })).toBeEnabled();
  });

  it('keeps the question open when Enter on a number asks it', async () => {
    const { user, selection } = await renderChoice(
      { id: 'scores', type: 'assign', targets: ['str', 'dex'], patterns: [[2, 1]] },
      { state: { options: { str: cursed } } },
    );
    const strength = screen.getByRole('combobox', { name: 'Strength' });

    strength.focus();
    await user.keyboard('{Enter}{ArrowDown}{Enter}');
    expect(screen.getByRole('alertdialog', { name: 'Take the curse?' })).toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(selection()).toBeUndefined();
    await waitFor(() => expect(strength).toHaveFocus());

    await user.keyboard('{Enter}{ArrowDown}{Enter}');
    await user.click(screen.getByRole('button', { name: 'Choose' }));
    expect(selection()).toEqual({ assign: { str: 2 } });
  });

  it('asks for typed points with Enter and shows the stored value after Cancel', async () => {
    const { user, selection } = await renderChoice(
      { id: 'points', type: 'budget', budget: 9, items: [{ target: 'str', min: 1, costs: [0, 2, 5] }] },
      { state: { options: { str: cursed } } },
    );
    const strength = screen.getByRole('spinbutton', { name: 'Strength' });

    await user.clear(strength);
    await user.type(strength, '3{Enter}');
    expect(screen.getByRole('alertdialog', { name: 'Take the curse?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(selection()).toBeUndefined();
    expect(strength).toHaveValue('1');
    await waitFor(() => expect(strength).toHaveFocus());

    await user.clear(strength);
    await user.type(strength, '3{Enter}');
    await user.click(screen.getByRole('button', { name: 'Choose' }));
    expect(selection()).toEqual({ spend: { str: 5 } });
  });

  it('moves the focus to the number when the confirmed step disables its button', async () => {
    const { user, selection } = await renderChoice(
      { id: 'points', type: 'budget', budget: 2, items: [{ target: 'str', min: 1, costs: [0, 2] }] },
      { state: { options: { str: cursed } } },
    );
    const increase = screen.getByRole('button', { name: 'Increase Strength' });

    await user.click(increase);
    await user.click(screen.getByRole('button', { name: 'Choose' }));

    expect(selection()).toEqual({ spend: { str: 2 } });
    expect(increase).toBeDisabled();
    await waitFor(() => expect(screen.getByRole('spinbutton', { name: 'Strength' })).toHaveFocus());
  });

  it.each([
    ['checkbox', skills, 'demo:skill:arcana', 'Arcana'],
    ['radio', weapons, 'axe', 'Axe'],
  ])('asks with Space on a %s and ignores Enter', async (role, choice, id, name) => {
    const { user, selection } = await renderChoice(choice, { state: { options: { [id]: cursed } } });
    const option = screen.getByRole(role, { name });

    option.focus();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await user.keyboard(' ');
    expect(screen.getByRole('alertdialog', { name: 'Take the curse?' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(selection()).toBeUndefined();
    await waitFor(() => expect(option).toHaveFocus());
  });

  it.each([
    ['offers no suggestion with more new picks than the occasion allows', ['demo:skill:arcana'], 0],
    ['offers a suggestion that keeps to the new picks', ['demo:skill:arcana', 'demo:skill:history'], 1],
  ])('%s', async (_, former, offered) => {
    await renderChoice(skills, {
      state: { suggestion: { selection: { entries: ['demo:skill:history', 'demo:skill:insight'] } } },
      newPicks: { former, max: 1, reason: 'Only 1 new pick.' },
    });

    expect(screen.queryAllByRole('button', { name: 'Use suggestion' })).toHaveLength(offered);
  });

  it('locks the earlier picks that stay and only takes new ones back', async () => {
    const { user, selection } = await renderChoice(skills, {
      initial: { choices: { 'create#test': { entries: ['demo:skill:arcana'] } } },
      lockedPicks: ['demo:skill:arcana'],
    });
    const earlier = await screen.findByRole('checkbox', { name: 'Arcana' });

    await user.click(earlier);
    expect(earlier).toBeChecked();
    expect(earlier).toHaveAccessibleDescription(/You chose this earlier, it stays/);

    const added = screen.getByRole('checkbox', { name: 'History' });
    await user.click(added);
    expect(selection()).toEqual({ entries: ['demo:skill:arcana', 'demo:skill:history'] });
    await user.click(added);
    expect(selection()).toEqual({ entries: ['demo:skill:arcana'] });
  });

  it('keeps the focus at the choice after a suggestion that asked first', async () => {
    const { user, selection } = await renderChoice(weapons, {
      state: { suggestion: { selection: { options: ['axe'] } }, options: { axe: cursed } },
    });

    await user.click(screen.getByRole('button', { name: 'Use suggestion' }));
    await user.click(await screen.findByRole('button', { name: 'Choose' }));

    expect(selection()).toEqual({ options: ['axe'] });
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('group', { name: 'Weapon' })).toContainElement(focused()));
  });
});
