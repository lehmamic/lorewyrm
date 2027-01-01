import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, Choice, ChoiceOption, Grant, PluginBundle } from '@lorewyrm/plugin-api';

import { openChoices } from '../../rule-engine/character-entries';
import { packFind } from '../../rule-engine/pack-find';
import type { PluginHost } from '../../rule-engine/plugin-host';
import { characterFixture, createFixtureApi, workflowDraftFixture } from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { deferred } from '../../test/deferred';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../../test/test-plugin-host';
import { autosaveDelay } from '../../workflows/use-workflow-draft';

const traveller: CharacterDraft = {
  systemId: 'drift-caravan',
  level: 1,
  values: { stamina: 3 },
  choices: {},
  entries: [{ id: 'drift-caravan:role:drover' }, { id: 'drift-caravan:home:dune' }],
};
const slow = { timeout: autosaveDelay * 4 };

const caravan = testBundleWithPackEntries('drift-caravan');

type SetUp = {
  bundle?: PluginBundle;
  hooks?: (plugin: PluginHost) => Partial<Pick<PluginHost, 'options' | 'validateStep'>>;
  finished?: CharacterDraft;
};

function setUp(state: CharacterDraft, stepId = 'gear', { bundle = caravan, hooks = () => ({}), finished }: SetUp = {}) {
  const rulePlugin = rulePluginFixture(bundle);
  const characters = [
    characterFixture({
      rulePlugin,
      name: 'Ada',
      currentCampaign: null,
      assignments: [],
      ruleSystem: { __typename: 'RuleSystem', id: 'drift-caravan', name: 'Drift Caravan' },
      draft: workflowDraftFixture({ stepId, state: JSON.stringify(state) }),
      state: finished ? JSON.stringify(finished) : null,
    }),
  ];
  const { onMutation, calls } = createCharacterMutations(characters, traveller, rulePlugin);
  const app = renderApp({
    path: '/characters/character-1/workflow',
    createPluginHost: () => {
      const plugin = createTestPluginHost([bundle]);
      return { ...plugin, ...hooks(plugin) };
    },
    fetchGraphQL: createFixtureApi({ campaigns: [], characters, onMutation }),
  });
  const lastState = () => {
    const saved = calls.filter(({ name }) => name === 'saveCharacterDraft').at(-1);
    return saved ? (JSON.parse(saved.input.state!) as CharacterDraft) : null;
  };

  return { ...app, user: userEvent.setup(), calls, lastState };
}

const bundled = (home: HTMLElement) => within(home).getByRole('radio', { name: 'Dune bundle' });

function pick(id: string, options: ChoiceOption[]): Choice {
  return { id, type: 'pick', count: 1, label: { en: id }, options };
}

const granting = (id: string, choice: Choice): ChoiceOption => ({
  id,
  label: { en: id },
  grants: [{ type: 'choice', choice } satisfies Grant],
});

// The camp asks this kit instead of its own, and the plugin offers every open choice of the camp.
function campWith(kit: Choice): SetUp {
  const entries = caravan.pack.entries.map((entry) =>
    entry.id === 'drift-caravan:home:dune' ? { ...entry, choices: [kit] } : entry,
  );
  const find = packFind((id: string) => entries.find((entry) => entry.id === id) ?? null, {});
  return {
    bundle: { ...caravan, pack: { ...caravan.pack, entries } },
    hooks: () => ({
      options: async (_, { character }) => ({
        choices: openChoices(character, find).filter(({ key }) => key.startsWith('drift-caravan:home:dune#')),
      }),
    }),
  };
}

describe('Starting packages in the equipment step', () => {
  it('shows a block for each entry with the contents of every package', async () => {
    const { container } = setUp(traveller);

    const role = await screen.findByRole('region', { name: 'Drover' });
    expect(screen.getByRole('region', { name: 'Dune camp' })).toBeInTheDocument();
    const road = within(role).getByRole('radio', { name: 'Road package' });
    expect(road).toHaveAccessibleDescription(/^Rope ×2, Awl ?, Tool of your craft, 15 MK$/);
    expect(within(role).getByRole('radio', { name: '80 MK' })).toHaveAccessibleDescription(
      'No goods, buy your own on the road.',
    );
    expect(screen.queryByText(/Starting money/)).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('asks a choice of a package at the package and sums the coins', async () => {
    const { container, user, lastState } = setUp({
      ...traveller,
      choices: { 'drift-caravan:role:drover#craft': { entries: ['drift-caravan:tool:chisel'] } },
    });
    const role = await screen.findByRole('region', { name: 'Drover' });
    const home = screen.getByRole('region', { name: 'Dune camp' });

    await user.click(within(role).getByRole('radio', { name: 'Road package' }));
    // The craft already names the tool, so it is not asked a second time.
    await waitFor(() =>
      expect(within(role).getByRole('radio', { name: 'Road package' })).toHaveAccessibleDescription(
        /^Rope ×2, Awl ?, Tool of your craft \(you choose this elsewhere\), 15 MK$/,
      ),
    );
    expect(screen.queryByRole('group', { name: 'Tool of your craft' })).not.toBeInTheDocument();

    await user.click(within(home).getByRole('radio', { name: 'Dune bundle' }));
    const instrument = await within(home).findByRole('group', { name: 'Instrument' });
    await user.click(within(instrument).getByRole('radio', { name: 'Hand drum' }));

    await waitFor(() =>
      expect(within(home).getByRole('radio', { name: 'Dune bundle' })).toHaveAccessibleDescription(
        /^Waterskin ×2, Bedroll ?, Hand drum ?, 14 MK$/,
      ),
    );
    expect(screen.getByText(/Starting money/)).toHaveTextContent(
      'Starting money: 29 MK (Drover 15 MK, Dune camp 14 MK)',
    );
    await waitFor(
      () =>
        expect(lastState()?.choices).toMatchObject({
          'drift-caravan:home:dune#kit': { options: ['a'] },
          'drift-caravan:home:dune#kit-instrument': { entries: ['drift-caravan:tool:hand-drum'] },
        }),
      slow,
    );
    await expectNoAxeViolations(container);

    await user.click(within(home).getByRole('radio', { name: '50 MK' }));
    expect(within(home).queryByRole('group', { name: 'Instrument' })).not.toBeInTheDocument();
    expect(screen.getByText(/Starting money/)).toHaveTextContent(
      'Starting money: 65 MK (Drover 15 MK, Dune camp 50 MK)',
    );
  });

  it('does not say that a choice is made while it is still open in another step', async () => {
    const { user } = setUp(traveller);
    const role = await screen.findByRole('region', { name: 'Drover' });
    const road = within(role).getByRole('radio', { name: 'Road package' });

    await user.click(road);

    await waitFor(() => expect(road).toHaveAccessibleDescription(/Tool of your craft \(you choose this elsewhere\)/));
    expect(screen.getByRole('button', { name: /^Role/ })).toHaveTextContent('1 open');
  });

  it('has no button that nobody sees', async () => {
    const { user } = setUp(traveller);
    const home = await screen.findByRole('region', { name: 'Dune camp' });
    await user.click(bundled(home));
    const instrument = await within(home).findByRole('group', { name: 'Instrument' });

    expect(within(instrument).getAllByRole('paragraph')[0]).toHaveTextContent('From Dune camp');
    expect(within(home).getAllByRole('button', { name: 'Dune camp' })).toHaveLength(1);
  });

  it('writes money with the name that the rule system gives its currency', async () => {
    const price = {
      id: 'price',
      label: { en: 'Price' },
      path: 'price',
      format: 'price' as const,
      currencies: [{ key: 'mk', label: { en: 'marks' } }],
    };
    const bundle = { ...caravan, pack: { ...caravan.pack, entryViews: { gear: { facts: [price] } } } };
    const { user } = setUp(traveller, 'gear', { bundle });
    const home = await screen.findByRole('region', { name: 'Dune camp' });
    expect(bundled(home)).toHaveAccessibleDescription(/14 marks$/);

    await user.click(bundled(home));

    expect(await screen.findByText('Starting money: 14 marks')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Review/ }));
    expect(await screen.findByRole('region', { name: 'Gear' })).toHaveTextContent(/Dune bundle: .*14 marks/);
  });

  it('asks a choice inside a choice of a package', async () => {
    const dye = pick('Dye', [{ id: 'red', label: { en: 'Red' } }]);
    const kit = pick('Kit', [granting('Weaver pack', pick('Cloth', [granting('Silk', dye)]))]);
    const { container, user, lastState } = setUp(traveller, 'gear', campWith(kit));
    const home = await screen.findByRole('region', { name: 'Dune camp' });

    await user.click(await within(home).findByRole('radio', { name: 'Weaver pack' }));
    const cloth = await within(home).findByRole('group', { name: 'Cloth' });
    await user.click(within(cloth).getByRole('radio', { name: 'Silk' }));
    const inner = await within(cloth).findByRole('group', { name: 'Dye' });
    await user.click(within(inner).getByRole('radio', { name: 'Red' }));

    await waitFor(
      () =>
        expect(lastState()?.choices).toEqual({
          'drift-caravan:home:dune#Kit': { options: ['Weaver pack'] },
          'drift-caravan:home:dune#Cloth': { options: ['Silk'] },
          'drift-caravan:home:dune#Dye': { options: ['red'] },
        }),
      slow,
    );
    await expectNoAxeViolations(container);
  });

  it('says that a choice is made elsewhere only when the plugin has answered for the picked package', async () => {
    const answered = deferred<void>();
    const { user } = setUp(traveller, 'gear', {
      hooks: ({ options }) => ({
        options: async (...call) => {
          if ('drift-caravan:home:dune#kit' in call[1].character.choices) {
            await answered.promise;
          }
          return options(...call);
        },
      }),
    });
    const home = await screen.findByRole('region', { name: 'Dune camp' });

    await user.click(bundled(home));
    expect(bundled(home)).toBeChecked();
    expect(bundled(home)).toHaveAccessibleDescription(/Bedroll ?, Instrument, 14 MK$/);

    answered.resolve();
    expect(await within(home).findByRole('group', { name: 'Instrument' })).toBeInTheDocument();
  });

  it('does not say that a choice is made elsewhere when the plugin fails after the pick', async () => {
    const kit = caravan.pack.entries
      .find(({ id }) => id === 'drift-caravan:home:dune')!
      .choices!.find(({ id }) => id === 'kit')!;
    const workflows = caravan.pack.workflows!.map((workflow) => ({
      ...workflow,
      steps: workflow.steps.map((step) => (step.id === 'gear' ? { ...step, choices: [kit] } : step)),
    }));
    const { user } = setUp(traveller, 'gear', {
      bundle: { ...caravan, pack: { ...caravan.pack, workflows } },
      hooks: () => ({
        options: (_, { character }) =>
          'create#kit' in character.choices ? Promise.reject(new Error('down')) : Promise.resolve({}),
      }),
    });

    await user.click(await screen.findByRole('radio', { name: 'Dune bundle' }));

    expect(await screen.findByText('The rule system could not narrow down this step')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Dune bundle' })).toHaveAccessibleDescription(
      /Bedroll ?, Instrument, 14 MK$/,
    );
  });

  it('moves through a choice inside a package with the keyboard without leaving the package', async () => {
    const { user, lastState } = setUp(traveller);
    const home = await screen.findByRole('region', { name: 'Dune camp' });
    await user.click(within(home).getByRole('radio', { name: 'Dune bundle' }));
    const instrument = await within(home).findByRole('group', { name: 'Instrument' });
    await user.click(within(instrument).getByRole('radio', { name: 'Bone flute' }));

    await user.keyboard('{ArrowDown>}{/ArrowDown}');

    await waitFor(() => expect(within(instrument).getByRole('radio', { name: 'Hand drum' })).toBeChecked());
    expect(within(home).getByRole('radio', { name: 'Dune bundle' })).toBeChecked();
    await waitFor(
      () =>
        expect(lastState()?.choices).toMatchObject({
          'drift-caravan:home:dune#kit': { options: ['a'] },
          'drift-caravan:home:dune#kit-instrument': { entries: ['drift-caravan:tool:hand-drum'] },
        }),
      slow,
    );
  });

  it('keeps the other equipment to choose and equip', async () => {
    const { user, lastState } = setUp(traveller);

    await user.click(await screen.findByRole('checkbox', { name: 'Whistle' }));

    await waitFor(() => expect(lastState()?.entries).toContainEqual({ id: 'drift-caravan:gear:whistle' }), slow);
    expect(screen.getByRole('checkbox', { name: 'Whistle: equipped' })).toBeInTheDocument();
  });
});

const purse = (...amounts: number[]) => ({
  entries: { types: ['gear'] },
  price: 'price',
  currencies: [{ key: 'mk', label: { en: 'MK' }, value: 1 }],
  budget: amounts.map((amount) => ({ currency: 'mk', amount })),
});

// The purse holds the 29 MK of the packages and 675 MK that no option names.
const higherStart: SetUp = {
  hooks: ({ options }) => ({
    options: async (...call) => ({ ...(await options(...call)), shop: purse(29, 675) }),
  }),
};
const bothPackages: CharacterDraft['choices'] = {
  'drift-caravan:role:drover#craft': { entries: ['drift-caravan:tool:chisel'] },
  'drift-caravan:role:drover#kit': { options: ['a'] },
  'drift-caravan:home:dune#kit': { options: ['a'] },
  'drift-caravan:home:dune#kit-instrument': { entries: ['drift-caravan:tool:hand-drum'] },
};

describe('Starting money beyond the packages', () => {
  it.each([
    [5, 'start level 5:'],
    [1, 'other:'],
  ])('joins the total and is named as a share for a creation that starts at level %i', async (startLevel, share) => {
    const { container } = setUp({ ...traveller, startLevel, choices: bothPackages }, 'gear', higherStart);

    await waitFor(() =>
      expect(screen.getByText(/^Starting money/)).toHaveTextContent(
        `Starting money: 704 MK (Drover 15 MK, Dune camp 14 MK, ${share} 675 MK)`,
      ),
    );
    await expectNoAxeViolations(container);
  });

  it('keeps the last right amounts until the purse of the shop follows a pick', async () => {
    const answered = deferred<void>();
    const { user } = setUp({ ...traveller, startLevel: 5 }, 'gear', {
      hooks: ({ options }) => ({
        options: async (...call) => {
          const picked = 'drift-caravan:home:dune#kit' in call[1].character.choices;
          if (picked) {
            await answered.promise;
          }
          return { ...(await options(...call)), shop: purse(picked ? 689 : 675) };
        },
      }),
    });
    const money = () => screen.getByText(/^Starting money/);
    await waitFor(() => expect(money()).toHaveTextContent('Starting money: 675 MK'));

    await user.click(bundled(await screen.findByRole('region', { name: 'Dune camp' })));
    expect(money()).toHaveTextContent(/^Starting money: 675 MK$/);

    answered.resolve();
    await waitFor(() =>
      expect(money()).toHaveTextContent('Starting money: 689 MK (Dune camp 14 MK, start level 5: 675 MK)'),
    );
  });

  it('is on the overview of a creation too', async () => {
    setUp({ ...traveller, startLevel: 5, choices: bothPackages }, 'review', higherStart);

    const received = await screen.findByRole('region', { name: 'What you receive' });
    await waitFor(() => expect(received).toHaveTextContent('Starting money: 704 MK'));
  });

  it('is not named again when a finished character changes something', async () => {
    const choices = { ...bothPackages, 'drift-caravan:role:drover#kit': { options: ['b'] } };
    setUp({ ...traveller, choices: bothPackages }, 'review', {
      ...higherStart,
      finished: { ...traveller, choices },
    });

    const received = await screen.findByRole('region', { name: 'What you receive' });
    await waitFor(() => expect(received).toHaveTextContent('Starting money: 15 MK'));
    expect(received).not.toHaveTextContent('675');
  });
});

describe('The overview of a creation', () => {
  const chosen: CharacterDraft['choices'] = {
    'drift-caravan:role:drover#craft': { entries: ['drift-caravan:tool:chisel'] },
    'drift-caravan:role:drover#kit': { options: ['a'] },
    'drift-caravan:home:dune#kit': { options: ['coins'] },
  };

  it('names each step with open choices, leads there and saves the draft', async () => {
    const { container, user } = setUp({ ...traveller, choices: {} }, 'review');

    const notice = (await screen.findByText('Still open before you can finish')).closest<HTMLElement>('[role=status]')!;
    const open = await within(notice).findByRole('button', { name: /^Gear 2 open/ });
    expect(within(notice).getByRole('button', { name: /^Role 1 open Craft tool: choose one/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Finish' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save and close' })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(open);
    expect(screen.getByRole('heading', { level: 2, name: 'Gear' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Save and close' })).toBeInTheDocument();
  });

  it('leaves the creation with the saved draft', async () => {
    const { user, router } = setUp(traveller, 'review');

    await user.click(await screen.findByRole('button', { name: 'Save draft' }));

    await waitFor(() => expect(router.state.location.pathname).not.toContain('workflow'));
  });

  // Picks the last package and opens the overview before the plugin has checked the steps again.
  async function openOverviewUnchecked(lastPackage: string) {
    let running = Promise.resolve();
    const { 'drift-caravan:home:dune#kit': _kit, ...choices } = chosen;
    const app = setUp({ ...traveller, choices }, 'gear', {
      hooks: ({ validateStep }) => ({
        validateStep: async (...call) => {
          await running;
          return validateStep(...call);
        },
      }),
    });
    const home = await screen.findByRole('region', { name: 'Dune camp' });
    await screen.findByText(/current, 1 open/);
    const checks = deferred<void>();
    running = checks.promise;
    await app.user.click(within(home).getByRole('radio', { name: lastPackage }));
    await app.user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Review' })).toBeInTheDocument();
    return { ...app, checks };
  }

  it('finishes a character that the last pick completed, although the checks still run', async () => {
    const { user, calls, checks } = await openOverviewUnchecked('50 MK');

    expect(screen.queryByRole('button', { name: 'Save draft' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Finish' }));
    checks.resolve();

    await waitFor(() => expect(calls.map(({ name }) => name)).toContain('completeCharacterWorkflow'));
  });

  it('offers to save the draft once the checks say that something is open, and keeps the focus', async () => {
    const { calls, checks } = await openOverviewUnchecked('Dune bundle');
    const button = screen.getByRole('button', { name: 'Finish' });
    button.focus();

    checks.resolve();

    expect(await screen.findByRole('button', { name: 'Save draft' })).toBe(button);
    expect(button).toHaveFocus();
    expect(screen.getByText(/Instrument: choose one/)).toBeInTheDocument();
    expect(calls.map(({ name }) => name)).not.toContain('completeCharacterWorkflow');
  });

  it('keeps the button to finish on a last step that is edited, and names what is open', async () => {
    const workflows = caravan.pack.workflows!.map((workflow) => ({
      ...workflow,
      steps: workflow.steps.filter(({ kind }) => kind !== 'review'),
    }));
    const { user, calls } = setUp({ ...traveller, choices: {} }, 'gear', {
      bundle: { ...caravan, pack: { ...caravan.pack, workflows } },
    });
    await screen.findByText(/current, 2 open/);

    await user.click(screen.getByRole('button', { name: 'Finish' }));

    expect(await screen.findByText('Still open before you can finish')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Finish' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save and close' })).toBeInTheDocument();
    expect(calls.map(({ name }) => name)).not.toContain('completeCharacterWorkflow');
  });

  it('shows the values and what was received from where, and finishes', async () => {
    const { container } = setUp({ ...traveller, choices: chosen }, 'review');

    expect(await screen.findByRole('button', { name: 'Finish' })).toBeInTheDocument();
    expect(await screen.findByText('Everything is chosen')).toBeInTheDocument();
    const received = await screen.findByRole('region', { name: 'What you receive' });
    expect(received).toHaveTextContent('Starting money: 65 MK (Drover 15 MK, Dune camp 50 MK)');
    await waitFor(() => expect(received).toHaveTextContent(/Rope ×2\s*from Drover/));
    expect(received).toHaveTextContent(/Herd sense\s*from Drover/);
    expect(received).toHaveTextContent(/Water finding\s*from Dune camp/);
    expect(received).toHaveTextContent(/Chisel\s*from Drover/);
    expect(screen.queryByText('Already yours')).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('lists only what a finished character did not have before', async () => {
    const ridge = { entries: [{ id: 'drift-caravan:role:drover' }, { id: 'drift-caravan:home:ridge' }] };
    const before = {
      'drift-caravan:role:drover#kit': { options: ['b'] },
      'drift-caravan:home:ridge#kit': { options: ['a'] },
    };
    const choices = { ...before, 'drift-caravan:role:drover#kit': { options: ['a'] } };
    setUp({ ...traveller, ...ridge, choices }, 'review', { finished: { ...traveller, ...ridge, choices: before } });

    const received = await screen.findByRole('region', { name: 'What you receive' });
    await waitFor(() => expect(received).toHaveTextContent(/Rope ×2\s*from Drover, Ridge village/));
    expect(received).toHaveTextContent(/Awl\s*from Drover/);
    expect(received).toHaveTextContent(/Starting money: 15 MK(?! \()/);
    expect(received).not.toHaveTextContent(/Mallet|Herd sense/);
  });

  it.each(['equipment', 'text'] as const)(
    'does not call a step of the kind %s empty when its hook fails',
    async (kind) => {
      const workflows = caravan.pack.workflows!.map((workflow) => ({
        ...workflow,
        steps: workflow.steps.map((step) =>
          step.id === 'gear' ? { id: step.id, kind, label: step.label, ...(kind === 'text' && { fields: [] }) } : step,
        ),
      }));
      setUp({ ...traveller, choices: chosen }, 'review', {
        bundle: { ...caravan, pack: { ...caravan.pack, workflows } },
        hooks: ({ options }) => ({
          options: (id, request, more) =>
            request.step === 'gear' ? Promise.reject(new Error('down')) : options(id, request, more),
        }),
      });

      const gear = await screen.findByRole('region', { name: 'Gear' });
      expect(gear).toHaveTextContent('Not everything here can be shown right now.');
      expect(gear).not.toHaveTextContent('Nothing chosen');
    },
  );
});
