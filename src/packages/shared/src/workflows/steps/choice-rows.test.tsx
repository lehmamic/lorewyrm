import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useReducer } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { Entry, PluginPack, Workflow, WorkflowStep } from '@lorewyrm/plugin-api';

import { offeredChoices } from '../../features/offered-choices';
import { openChoices } from '../../rule-engine/character-entries';
import { packFind } from '../../rule-engine/pack-find';
import { PluginHostProvider } from '../../rule-engine/plugin-host-context';
import { Providers } from '../../test/render-app';
import { createTestPluginHost } from '../../test/test-plugin-host';
import { reduceWithEntries, type WorkflowDraftAction, type WorkflowDraftState } from '../workflow-draft';
import { SelectEntryStep } from './select-entry-step';

const word = (id: string, name: string, more: Partial<Entry> = {}): Entry => ({
  id,
  type: id.split(':')[1]!,
  name: { en: name },
  ...more,
});

const colours = (id: string, label: string, feature: string) => ({
  id,
  type: 'pick' as const,
  count: 1,
  feature,
  label: { en: label },
  options: [
    { id: 'red', label: { en: `Red ${label}` }, grants: [] },
    { id: 'blue', label: { en: `Blue ${label}` }, grants: [] },
  ],
});

const pack: PluginPack = {
  entries: [
    word('demo:class:keeper', 'Keeper', {
      choices: [colours('flame', 'Flame', 'demo:feature:lantern'), colours('verse', 'Verse', 'demo:feature:song')],
    }),
    word('demo:class:runner', 'Runner'),
    word('demo:feature:lantern', 'Lantern', {
      description: { en: 'You carry a lantern.\n\nIt never goes out.' },
    }),
    word('demo:feature:song', 'Song', { summary: { en: 'You know old songs.' } }),
  ],
};

const calling: WorkflowStep = {
  id: 'class',
  kind: 'select-entry',
  label: { en: 'Class' },
  entries: { types: ['class'] },
};
const songs: WorkflowStep = { id: 'songs', kind: 'choices', label: { en: 'Songs' } };
const workflow: Workflow = { id: 'create', kind: 'create', label: { en: 'Create' }, steps: [calling, songs] };
const verseKey = 'demo:class:keeper#verse';

const find = packFind((id: string) => pack.entries.find((entry) => entry.id === id) ?? null, {});

function setUp() {
  const openStep = vi.fn();
  function Harness() {
    const [state, dispatch] = useReducer(
      (current: WorkflowDraftState, action: WorkflowDraftAction) => reduceWithEntries(current, action, find),
      {
        stepId: calling.id,
        name: 'Ada',
        character: { systemId: 'demo', values: {}, choices: {}, entries: [{ id: 'demo:class:keeper' }] },
        startValues: {},
      },
    );
    const all = openChoices(state.character, find);
    const options = { choices: all.filter(({ key }) => key !== verseKey) };
    const optionsByStep = new Map([
      [calling.id, options],
      [songs.id, { choices: all.filter(({ key }) => key === verseKey) }],
    ]);
    const openIssues = options.choices
      .filter(({ key }) => !state.character.choices[key])
      .map(({ key }) => ({ code: 'missing', choice: key, message: 'Choose one.' }));
    return (
      <SelectEntryStep
        workflow={workflow}
        steps={[calling, songs]}
        step={calling}
        label="Class"
        state={state}
        options={options}
        areOptionsCurrent
        issues={[]}
        openIssues={openIssues}
        optionsByStep={null}
        offered={offeredChoices(workflow, state.character, find, optionsByStep)}
        pack={pack}
        pluginId="demo@1.0.0"
        sheet={null}
        finished={null}
        openStep={openStep}
        dispatch={dispatch}
      />
    );
  }
  const { container } = render(
    <Providers>
      <PluginHostProvider
        createPluginHost={() =>
          createTestPluginHost({
            describeOptions: () =>
              Promise.resolve({
                'demo:class:keeper': { features: ['demo:feature:lantern', 'demo:feature:song'] },
              }),
          })
        }
      >
        <Harness />
      </PluginHostProvider>
    </Providers>,
  );
  const rows = () => within(screen.getByRole('group', { name: 'Features and choices' }));
  return { user: userEvent.setup(), container, openStep, rows };
}

describe('the rows of a step', () => {
  it('opens a row with an open choice, keeps it open after the pick and names what was picked', async () => {
    const { user, container, rows } = setUp();

    const lantern = await screen.findByRole('button', { name: /^Lantern ?1 open$/ });
    await waitFor(() => expect(lantern).toHaveAttribute('aria-expanded', 'true'));
    expect(rows().getByRole('button', { name: 'Song' })).toHaveAttribute('aria-expanded', 'false');
    expect(rows().getByRole('button', { name: 'Song' })).toHaveAccessibleDescription('You know old songs.');
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('radio', { name: 'Red Flame' }));

    expect(lantern).toHaveAttribute('aria-expanded', 'true');
    expect(lantern).toHaveAccessibleName('Lantern');
    expect(lantern).toHaveAccessibleDescription('Red Flame');
  });

  it('shows the first paragraph of the rule beside a choice and the rest on demand', async () => {
    const { user, rows } = setUp();

    expect(await screen.findByText('You carry a lantern.')).toBeInTheDocument();
    expect(rows().queryByText('It never goes out.')).not.toBeInTheDocument();
    await user.click(rows().getByRole('button', { name: 'Read the whole rule' }));
    expect(rows().getByText('It never goes out.')).toBeInTheDocument();
    await user.click(rows().getByRole('button', { name: 'Shorten the rule' }));
    expect(rows().queryByText('It never goes out.')).not.toBeInTheDocument();
  });

  it('leads to the step that asks a choice of a feature', async () => {
    const { user, openStep, rows } = setUp();

    await user.click(await screen.findByRole('button', { name: 'Song' }));
    await user.click(rows().getByRole('button', { name: 'Step “Songs”: Verse' }));

    expect(openStep).toHaveBeenCalledWith('songs');
  });
});

describe('the card of the selected entry', () => {
  it('gives way to the picker alone, and takes the earlier choices back with the entry', async () => {
    const { user } = setUp();
    await user.click(await screen.findByRole('radio', { name: 'Red Flame' }));

    await user.click(screen.getByRole('button', { name: 'Change Keeper' }));
    expect(screen.getByRole('radio', { name: 'Keeper' })).toHaveFocus();
    expect(screen.queryByRole('group', { name: 'Features and choices' })).not.toBeInTheDocument();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', { name: 'Keeper' })).toBeChecked();

    await user.click(screen.getByRole('button', { name: 'Keep Keeper' }));
    expect(screen.getByRole('heading', { name: 'Keeper' })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Change Keeper' }));
    await user.click(screen.getByRole('radio', { name: 'Runner' }));
    expect(screen.getByRole('heading', { name: 'Runner' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Change Runner' }));
    expect(screen.getByRole('radio', { name: 'Runner' })).toHaveFocus();
    await user.click(screen.getByRole('radio', { name: 'Keeper' }));

    expect(await screen.findByRole('button', { name: 'Lantern' })).toHaveAccessibleDescription('Red Flame');
  });
});
