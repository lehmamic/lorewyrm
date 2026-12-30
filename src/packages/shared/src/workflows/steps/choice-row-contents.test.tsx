import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentType } from 'react';
import { describe, expect, it, vi } from 'vitest';

import type {
  CharacterDraft,
  Choice,
  Entry,
  OpenChoice,
  OptionDescriptions,
  PluginPack,
  StepIssue,
  StepOptions,
  Workflow,
  WorkflowStep,
} from '@lorewyrm/plugin-api';

import { openChoices } from '../../rule-engine/character-entries';
import { packFind } from '../../rule-engine/pack-find';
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

// Handed out on the tiles of a base choice on the same values.
const gift: OpenChoice = {
  key: 'demo:origin:cliff#gift',
  choice: { id: 'gift', type: 'assign', label: { en: 'Gift' }, targets: ['str', 'dex'], patterns: [[2, 1]] },
};
const scores: OpenChoice = {
  key: 'create#scores',
  choice: {
    id: 'scores',
    type: 'assign',
    mode: 'set',
    label: { en: 'Scores' },
    targets: ['str', 'dex'],
    patterns: [[9, 8]],
  },
};
const inRow = (open: OpenChoice): OpenChoice => ({ ...open, choice: { ...open.choice, feature: might } });
const missing = ({ key }: OpenChoice): StepIssue => ({ code: 'missing', choice: key, message: 'Hand them out.' });

type Shown = {
  Step?: ComponentType<StepProps>;
  choice?: Choice;
  choices?: CharacterDraft['choices'];
  values?: CharacterDraft['values'];
  options?: StepOptions;
  openIssues?: StepIssue[];
  offers?: Promise<[]>;
  issues?: StepIssue[];
  before?: WorkflowStep[];
  openStep?: (stepId: string) => void;
};

function show({
  Step = SelectEntryStep,
  choice,
  choices = {},
  values = {},
  options = {},
  openIssues = [],
  offers = Promise.resolve([]),
  issues = [],
  before = [],
  openStep = () => undefined,
}: Shown) {
  const pack: PluginPack = {
    values: { str: { label: { en: 'Strength' } }, dex: { label: { en: 'Dexterity' } } } as PluginPack['values'],
    sheet: {
      sections: [
        {
          id: 'values',
          label: { en: 'Values' },
          fields: ['str', 'dex'].map((id) => ({ id, widget: 'ability', bind: `values.${id}` })),
        },
      ],
    } as unknown as PluginPack['sheet'],
    entries: [
      entry('demo:origin:cliff', 'Cliff born', { choices: [gift.choice] }),
      entry(keeper, 'Keeper', { choices: choice ? [choice] : [] }),
      entry(might, 'Might', { summary: { en: 'You are strong.' } }),
      entry('demo:feature:extra', 'Extra'),
      swift,
    ],
  };
  const find = packFind((id: string) => pack.entries.find((candidate) => candidate.id === id) ?? null, {});
  const step: WorkflowStep = {
    id: 'class',
    kind: Step === ChoicesStep ? 'choices' : 'select-entry',
    label: { en: 'Class' },
    entries: { types: ['class'] },
  };
  const workflow: Workflow = { id: 'create', kind: 'create', label: { en: 'Create' }, steps: [...before, step] };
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
  const { unmount } = render(
    <Providers>
      <PluginHostProvider createPluginHost={() => host}>
        <RuleEntriesContext value={entries}>
          <Step
            workflow={workflow}
            steps={[...before, step]}
            step={step}
            label="Class"
            state={{ stepId: step.id, name: '', character, startValues: {} }}
            options={{ choices: openChoices(character, find), ...options }}
            areOptionsCurrent
            issues={issues}
            openIssues={openIssues}
            optionsByStep={null}
            offered={[]}
            pack={pack}
            pluginId={pluginId}
            sheet={null}
            finished={null}
            openStep={openStep}
            dispatch={() => undefined}
          />
        </RuleEntriesContext>
      </PluginHostProvider>
    </Providers>,
  );
  return { user: userEvent.setup(), unmount };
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

describe('a bonus on the tiles of a step with rows', () => {
  const plus = () => screen.getAllByRole('button', { name: /^\+2 .* from / });

  it.each([
    ['of the background', gift],
    ['of a feature', inRow(gift)],
  ])('stands at the loose base when it is %s', async (_, bonus) => {
    show({ Step: ChoicesStep, options: { choices: [bonus, scores] } });

    const base = await screen.findByRole('group', { name: 'Scores' });
    expect(within(base).getByRole('group', { name: 'Gift' })).toBeInTheDocument();
    expect(within(base).getAllByRole('button', { name: /^\+2 .* from / })).toEqual(plus());
    expect(plus()).toHaveLength(2);
    expect(screen.getAllByRole('group', { name: 'Gift' })).toHaveLength(1);
    expect(screen.queryByRole('group', { name: 'Features and choices' })).not.toBeInTheDocument();
  });

  it.each([
    ['a step of choices', ChoicesStep],
    ['the step of an entry', SelectEntryStep],
  ])('stands in the row of its base in %s, and counts there', async (_, Step) => {
    const base = inRow(scores);
    const issues = [missing(base), missing(gift)];
    show({ Step, options: { choices: [gift, base] }, issues, openIssues: issues });

    expect(await screen.findByRole('button', { name: /^Might ?2 open$/ })).toHaveAttribute('aria-expanded', 'true');
    const group = screen.getByRole('group', { name: 'Scores' });
    expect(within(group).getByRole('group', { name: 'Gift' })).toHaveTextContent('Hand them out.');
    expect(screen.getAllByRole('group', { name: 'Gift' })).toHaveLength(1);
    expect(plus()).toHaveLength(2);
  });

  it('opens the row while only the bonus is open, and names both when nothing is', async () => {
    const base = inRow(scores);
    const chosen = { [base.key]: { assign: { str: 9, dex: 8 } } };
    const options = { choices: [base, gift] };
    const { unmount } = show({ choices: chosen, options });
    expect(await screen.findByRole('button', { name: 'Might' })).toHaveAttribute('aria-expanded', 'true');
    unmount();

    show({ choices: { ...chosen, [gift.key]: { assign: { str: 2, dex: 1 } } }, options });
    const row = await screen.findByRole('button', { name: 'Might' });
    expect(row).toHaveAttribute('aria-expanded', 'false');
    expect(row).toHaveAccessibleDescription('Strength 9, Dexterity 8, Strength +2, Dexterity +1');
  });

  it('stays in its own row without a base in its step', async () => {
    show({ options: { choices: [inRow(gift)] } });

    await waitFor(async () =>
      expect(await screen.findByRole('button', { name: 'Might' })).toHaveAttribute('aria-expanded', 'true'),
    );
    expect(screen.getByRole('group', { name: 'Gift' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^\+2 / })).not.toBeInTheDocument();
  });

  it.each([
    ['a step of choices', ChoicesStep],
    ['the step of an entry', SelectEntryStep],
  ])('leads from %s to the step that would bring it', async (_, Step) => {
    const openStep = vi.fn();
    const origin: WorkflowStep = {
      id: 'origin',
      kind: 'select-entry',
      label: { en: 'Origin' },
      entries: { types: ['origin'] },
    };
    const { user } = show({ Step, options: { choices: [scores] }, before: [origin], openStep });

    await user.click(await screen.findByRole('button', { name: 'Go to Origin' }));

    expect(openStep).toHaveBeenCalledWith('origin');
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
