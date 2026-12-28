import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentType } from 'react';
import { describe, expect, it } from 'vitest';

import {
  type CharacterDraft,
  type Choice,
  type Entry,
  openChoices,
  type OptionDescriptions,
  type PluginPack,
  type StepIssue,
  type StepOptions,
  type Workflow,
  type WorkflowStep,
} from '@lorewyrm/plugin-api';

import { PluginHostProvider } from '../../rule-engine/plugin-host-context';
import { createRuleEntries } from '../../rule-engine/rule-entries/create-rule-entries';
import { RuleEntriesContext } from '../../rule-engine/rule-entries/rule-entries-context';
import { deferred } from '../../test/deferred';
import { Providers } from '../../test/render-app';
import { createTestPluginHost } from '../../test/test-plugin-host';
import { ChoicesStep } from './choices-step';
import { SelectEntryStep } from './select-entry-step';
import type { StepProps } from './step-props';

const pluginId = 'demo@1.0.0';
const keeper = 'demo:class:keeper';
const might = 'demo:feature:might';

const entry = (id: string, name: string, more: Partial<Entry> = {}): Entry => ({
  id,
  type: id.split(':')[1]!,
  name: { en: name },
  ...more,
});

const swift = entry('demo:feat:swift', 'Swift', { description: { en: 'You run.' } });
const oath = entry('demo:feature:oath', 'Hidden oath');

const answers: OptionDescriptions = {
  [keeper]: { features: [might, oath.id] },
  [swift.id]: { facts: [{ label: 'Speed', text: '12 fields' }] },
};

const boost: Choice = {
  id: 'made',
  type: 'assign',
  feature: might,
  targets: ['str', 'dex'],
  patterns: [[2, 1]],
};
const rolled: Choice = { id: 'made', type: 'roll', feature: might, dice: '1d6', targets: ['str'] };
const bought: Choice = {
  id: 'made',
  type: 'budget',
  feature: might,
  budget: 5,
  items: [{ target: 'str', min: 1, costs: [0, 1, 2] }],
};
const colour: Choice = {
  id: 'made',
  type: 'pick',
  count: 1,
  feature: might,
  label: { en: 'Colour' },
  options: [{ id: 'red', label: { en: 'Red' }, grants: [] }],
};

type Shown = {
  Step?: ComponentType<StepProps>;
  choice?: Choice;
  choices?: CharacterDraft['choices'];
  values?: CharacterDraft['values'];
  options?: StepOptions;
  openIssues?: StepIssue[];
  offers?: Promise<[]>;
};

function show({
  Step = SelectEntryStep,
  choice,
  choices = {},
  values = {},
  options = {},
  openIssues = [],
  offers = Promise.resolve([]),
}: Shown) {
  const pack: PluginPack = {
    values: { str: { label: { en: 'Strength' } }, dex: { label: { en: 'Dexterity' } } } as PluginPack['values'],
    entries: [
      entry(keeper, 'Keeper', { choices: choice ? [choice] : [] }),
      entry(might, 'Might', { summary: { en: 'You are strong.' } }),
      entry('demo:feature:extra', 'Extra'),
      swift,
    ],
  };
  const find = (id: string) => pack.entries.find((candidate) => candidate.id === id) ?? null;
  const step: WorkflowStep = {
    id: 'class',
    kind: Step === ChoicesStep ? 'choices' : 'select-entry',
    label: { en: 'Class' },
    entries: { types: ['class'] },
  };
  const workflow: Workflow = { id: 'create', kind: 'create', label: { en: 'Create' }, steps: [step] };
  const character: CharacterDraft = { systemId: 'demo', values, choices, entries: [{ id: keeper }] };
  const entries = createRuleEntries(
    pack,
    {
      byFilter: () => offers,
      byIds: async (ids) => (ids.includes(oath.id) ? [{ entry: oath, isOpen: false, isInCompendium: true }] : []),
    },
    new Map(),
    pluginId,
  );
  const host = createTestPluginHost({ describeOptions: () => Promise.resolve(answers) });
  render(
    <Providers>
      <PluginHostProvider createPluginHost={() => host}>
        <RuleEntriesContext value={entries}>
          <Step
            workflow={workflow}
            steps={[step]}
            step={step}
            label="Class"
            state={{ stepId: step.id, name: '', character, startValues: {} }}
            options={{ choices: openChoices(character, find), ...options }}
            issues={[]}
            openIssues={openIssues}
            optionsByStep={null}
            offered={[]}
            pack={pack}
            pluginId={pluginId}
            sheet={null}
            openStep={() => undefined}
            dispatch={() => undefined}
          />
        </RuleEntriesContext>
      </PluginHostProvider>
    </Providers>,
  );
  return { user: userEvent.setup() };
}

const key = `${keeper}#made`;

describe('the content of a row', () => {
  it.each([
    ['assigned', { choice: boost, choices: { [key]: { assign: { str: 2, dex: 1 } } } }, 'Strength +2, Dexterity +1'],
    ['rolled', { choice: rolled, choices: { [key]: { assign: { str: 12 } } } }, 'Strength 12'],
    ['bought', { choice: bought, choices: { [key]: { spend: { str: 2 } } }, values: { str: 3 } }, 'Strength 3'],
  ])('names what was %s while it is closed', async (_, shown, text) => {
    show(shown);

    const row = await screen.findByRole('button', { name: 'Might' });
    expect(row).toHaveAttribute('aria-expanded', 'false');
    expect(row).toHaveAccessibleDescription(text);
  });

  it.each([
    ['nothing names', []],
    ['an issue names without its key', [{ code: 'missing', message: 'Choose a colour.' }]],
  ])('opens for an unanswered choice that %s, without a mark', async (_, openIssues) => {
    const { user } = show({ choice: colour, openIssues });

    const row = await screen.findByRole('button', { name: 'Might' });
    await waitFor(() => expect(row).toHaveAttribute('aria-expanded', 'true'));

    await user.click(row);
    expect(row).toHaveAttribute('aria-expanded', 'false');
  });

  it('stays closed when its choice is answered', async () => {
    show({ choice: colour, choices: { [key]: { options: ['red'] } } });

    expect(await screen.findByRole('button', { name: 'Might' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('stands beside what the step gains', async () => {
    show({ options: { gains: ['demo:feature:extra', might] } });

    expect(await screen.findByRole('button', { name: 'Extra' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Hidden oath' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Might' })).toHaveLength(1);
  });

  it('shows the facts of a gain', async () => {
    const { user } = show({ Step: ChoicesStep, options: { gains: [swift.id] } });

    await user.click(await screen.findByRole('button', { name: 'Swift' }));

    expect(await screen.findByRole('definition')).toHaveTextContent('12 fields');
  });

  it('says of an entry from a locked book only that it is not available', async () => {
    const { user } = show({});

    await user.click(await screen.findByRole('button', { name: 'Hidden oath' }));

    expect(await screen.findByText('This entry is not available.')).toBeInTheDocument();
  });
});

describe('the focus of the picker', () => {
  const change = async () => {
    const offers = deferred<[]>();
    const { user } = show({ offers: offers.promise });
    await user.click(await screen.findByRole('button', { name: 'Change Keeper' }));
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    return { user, offers };
  };

  it('goes to the selected card once the offers have loaded', async () => {
    const { offers } = await change();

    offers.resolve([]);

    await waitFor(() => expect(screen.getByRole('radio', { name: 'Keeper' })).toHaveFocus());
  });

  it('stays where the player went while the offers were loading', async () => {
    const { user, offers } = await change();
    await user.tab();
    const keep = screen.getByRole('button', { name: 'Keep Keeper' });
    expect(keep).toHaveFocus();

    offers.resolve([]);

    await screen.findByRole('radio', { name: 'Keeper' });
    expect(keep).toHaveFocus();
  });
});
