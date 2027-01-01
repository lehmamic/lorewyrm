import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RouteObject } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TooltipProvider } from '@lorewyrm/design-system';
import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type {
  CharacterDraft,
  CharacterPlay,
  Choice,
  PluginBundle,
  RollDescription,
  SheetAction,
} from '@lorewyrm/plugin-api';

import type { PlayPatch } from '../../character-sheet/merge-patch';
import { CharacterPeek } from '../../characters/character-peek';
import { Locale } from '../../i18n/locale';
import { PluginError } from '../../rule-engine/plugin-error';
import { PluginErrorKind } from '../../rule-engine/plugin-error-kind';
import type { PluginHost } from '../../rule-engine/plugin-host';
import { SideToolsProvider } from '../../side-tools/side-tools-provider';
import { campaignFixture, type CharacterFixture, characterFixture, createFixtureApi } from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { type EntryFixture, entryFixture } from '../../test/compendium-fixtures';
import { deferred } from '../../test/deferred';
import { failedPlugin } from '../../test/failed-answers';
import { findUndoButton } from '../../test/find-undo-button';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../../test/test-plugin-host';

const path = '/campaigns/campaign-1/characters/character-1';
const watch = testBundleWithPackEntries('cinder-watch');
const warden: CharacterDraft = {
  systemId: 'cinder-watch',
  level: 1,
  values: { might: 2, quickness: 1 },
  choices: {
    'cinder-watch:calling:warden#drills': { entries: ['cinder-watch:tool:fire-hook', 'cinder-watch:tool:sling'] },
    'create#watchword': { options: ['steady'] },
    'create#home': { options: ['tower'] },
  },
  entries: [{ id: 'cinder-watch:calling:warden' }],
};

const impossible = { tone: 'impossible' as const, label: 'Not possible', short: 'X', reason: 'No free hand' };

type SetUp = {
  character?: Partial<CharacterFixture>;
  play?: CharacterPlay;
  search?: string;
  locale?: Locale;
  bundle?: PluginBundle;
  routes?: RouteObject[];
  compendium?: EntryFixture[];
  untilAnswered?: Promise<void>;
  validateStep?: PluginHost['validateStep'];
  optionsOf?: PluginHost['options'];
};

function setUp({
  character,
  play = {},
  search = '',
  locale,
  bundle = watch,
  routes,
  compendium,
  untilAnswered,
  validateStep,
  optionsOf,
}: SetUp = {}) {
  const rulePlugin = rulePluginFixture(bundle);
  const characters = [
    characterFixture({
      name: 'Aria',
      status: 'ACTIVE',
      state: JSON.stringify(warden),
      draft: null,
      play: JSON.stringify(play),
      ruleSystem: { __typename: 'RuleSystem', id: 'cinder-watch', name: 'Cinder Watch' },
      rulePlugin,
      ...character,
    }),
  ];
  const { onMutation, calls, fail, closes } = createCharacterMutations(characters, warden, rulePlugin);
  const plugin = createTestPluginHost([bundle]);
  const options = vi.fn<PluginHost['options']>((...call) => (optionsOf ?? plugin.options)(...call));
  const app = renderApp({
    path: `${path}${search}`,
    locale,
    routes,
    createPluginHost: () => createTestPluginHost([bundle], { options, ...(validateStep && { validateStep }) }),
    fetchGraphQL: createFixtureApi({
      campaigns: [
        campaignFixture({
          ruleSystem: { __typename: 'RuleSystem', id: 'cinder-watch', name: 'Cinder Watch' },
          rulePlugin,
          characters,
        }),
      ],
      compendium,
      onMutation: async (...mutation) => {
        await untilAnswered;
        return onMutation!(...mutation);
      },
    }),
  });
  const inputsOf = <T,>(mutation: string) =>
    calls.filter(({ name }) => name === mutation).map(({ input }) => input as T);
  const patches = () =>
    inputsOf<{ patch: string }>('changeCharacterPlay').map(({ patch }) => JSON.parse(patch) as PlayPatch);
  const changes = () =>
    inputsOf<{ changes: { key: string; selection: string | null }[] }>('changeCharacterChoices').flatMap((input) =>
      input.changes.map(({ key, selection }) => ({ key, selection: selection && (JSON.parse(selection) as unknown) })),
    );
  return { ...app, user: userEvent.setup(), calls, fail, closes, options, patches, changes };
}

function calculated(actions: SheetAction[], rolls: RollDescription[] = []): Partial<CharacterFixture> {
  return {
    calculation: {
      __typename: 'CharacterCalculation',
      pluginVersion: watch.manifest.version,
      stats: JSON.stringify({ values: {}, resources: {}, actions }),
      rolls: JSON.stringify(rolls),
    },
    lockedOptions: [
      {
        __typename: 'LockedOption',
        entryId: 'cinder-watch:tool:locked',
        name: 'Locked',
        books: ['Sample Handbook'],
        isChosen: true,
        isItem: false,
      },
    ],
  };
}

const action = (name: string) => screen.findByRole('listitem', { name });
const attack = async (name: string) => (await screen.findByRole('rowheader', { name })).closest('tbody')!;
const queryAttack = (name: string) => screen.queryByRole('rowheader', { name });
const filters = () => within(screen.getByRole('radiogroup', { name: 'Filter actions' })).getAllByRole('radio');

describe('The actions of a character', () => {
  it('shows rolls, damage, properties and the explanation of every action', async () => {
    const { container } = setUp();

    const hook = await attack('Fire hook');
    expect(within(hook).getByText('+4')).toBeInTheDocument();
    expect(within(hook).getByText('1d8+3')).toBeInTheDocument();
    expect(within(hook).getByText(/two hands/)).toBeInTheDocument();
    expect(within(hook).getByText(/Trick: drag the target/)).toBeInTheDocument();
    expect(within(await action('Kindle')).queryByRole('term')).not.toBeInTheDocument();
    const general = within(screen.getByRole('list', { name: 'Always available:' }));
    expect(general.getByRole('button', { name: 'Keep low' })).toBeInTheDocument();
    expect(within(await attack('Smoke pot')).getByText(/^DC \d+ Quickness$/)).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it.each([
    [Locale.English, 'two hands', 'iron claw'],
    [Locale.German, 'beidhändig', 'Eisenklaue'],
  ])('links a weapon property and a word form of its plugin in %s', async (locale, property, wordForm) => {
    setUp({ locale });

    const [term] = await screen.findAllByRole('link', { name: property });
    const [form] = await screen.findAllByRole('link', { name: wordForm });
    expect(term).toHaveAttribute('href', expect.stringMatching(/trait%3Atwo-handed$/));
    expect(form).toHaveAttribute('href', expect.stringMatching(/trait%3Ahooked$/));
  });

  it.each([
    ['every roll', undefined, ['+5', '1d6+3', '+4', '1d6+1', '1d10']],
    ['the other rolls when one is impossible', impossible, ['+5', '1d6+3', expect.stringMatching(/^—/), '—', '1d10']],
  ])('shows the damage of %s directly after its roll', async (_, circumstance, shown) => {
    const rolls: RollDescription[] = [
      { id: 'main', type: 'attack', text: '+5', damage: [{ id: 'main-hit', type: 'damage', text: '1d6+3' }] },
      {
        id: 'off',
        type: 'attack',
        text: '+4',
        damage: [{ id: 'off-hit', type: 'damage', text: '1d6+1' }],
        circumstance,
      },
      { id: 'burn', type: 'damage', text: '1d10' },
    ];
    setUp({
      character: calculated([{ id: 'flurry', label: { en: 'Flurry' }, rolls: ['main', 'burn', 'off'] }], rolls),
    });

    const cells = within(await attack('Flurry'))
      .getAllByRole('cell')
      .filter((cell) => ['hit', 'damage'].includes(cell.dataset.column!) && cell.textContent !== '');
    expect(cells.map(({ textContent }) => textContent)).toEqual(shown);
  });

  it('does not repeat the name of the action beside its damage', async () => {
    setUp({
      character: calculated(
        [{ id: 'cone', label: { en: 'Cone of Cold' }, rolls: ['cone'] }],
        [
          {
            id: 'cone',
            type: 'save',
            text: 'DC 16 CON',
            damage: [{ id: 'cone-damage', type: 'damage', label: 'Cone of Cold', dice: '8d8', text: '8d8 cold' }],
          },
        ],
      ),
    });

    const cone = await attack('Cone of Cold');

    expect(within(cone).getByRole('button', { name: 'Roll Cone of Cold, Damage: 8d8 cold' })).toBeInTheDocument();
    expect(within(cone).getAllByText('Cone of Cold')).toHaveLength(1);
  });

  it('opens the details of an entry that only an action of the stored calculation names', async () => {
    const id = 'cinder-watch:tool:signal-lamp';
    setUp({
      character: calculated([{ id: 'signal', label: { en: 'Signal' }, entry: id }]),
      compendium: [entryFixture({ id, systemId: 'cinder-watch', type: 'tool', name: 'Signal lamp', data: null })],
    });

    expect(await within(await action('Signal')).findByRole('button')).toBeInTheDocument();
  });

  it('titles each group of actions with a heading below the one of the section', async () => {
    setUp();
    await attack('Fire hook');

    expect(screen.getByRole('heading', { level: 3, name: 'Reaction' })).toBeInTheDocument();
  });

  it('filters the actions and keeps the filter in the URL', async () => {
    const { user, router } = setUp();
    await attack('Fire hook');

    expect(filters().map((chip) => chip.textContent)).toEqual([
      'All',
      'Attack',
      'Action',
      'Bonus action',
      'Reaction',
      'Other',
      'Limited use',
    ]);

    await user.click(screen.getByRole('radio', { name: 'Reaction' }));
    expect(router.state.location.search).toBe('?actions=group-reaction');
    expect(screen.getByRole('rowheader', { name: 'Riposte' })).toBeInTheDocument();
    expect(queryAttack('Fire hook')).not.toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Reaction' }));
    expect(screen.getByRole('radio', { name: 'Reaction' })).toBeChecked();

    await user.click(screen.getByRole('radio', { name: 'All' }));
    expect(router.state.location.search).toBe('');
  });

  it.each(['?actions=group-song', '?actions='])('shows all actions for %s', async (search) => {
    setUp({ search });

    expect(await attack('Fire hook')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();
  });

  it('opens with the filter of the URL', async () => {
    setUp({ search: '?actions=limited' });

    expect(await attack('Smoke pot')).toBeInTheDocument();
    expect(queryAttack('Fire hook')).not.toBeInTheDocument();
  });

  it('ticks off a use that two actions and the resource list share', async () => {
    const { user, patches } = setUp();

    await user.click(within(await action('Rally')).getByRole('checkbox', { name: 'Breath: use 1' }));

    const whistle = await action('Whistle code');
    expect(within(whistle).getByRole('group', { name: 'Breath: 2 of 3 left · Breather' })).toBeInTheDocument();
    expect(screen.getAllByRole('group', { name: 'Breath: 2 of 3 left · Breather' })).toHaveLength(4);
    await waitFor(() => expect(patches()).toEqual([{ used: { breath: 1 } }]));
  });

  it('changes nothing for someone who may not edit', async () => {
    setUp({ character: { viewerCanEdit: false } });

    const rally = await action('Rally');
    expect(within(rally).queryByRole('checkbox')).not.toBeInTheDocument();
    await openTab(userEvent.setup(), 'Features');
    expect(screen.queryByRole('button', { name: `Change ${drills}` })).not.toBeInTheDocument();
  });

  const besideThePage = [
    {
      path: '*',
      element: (
        <TooltipProvider>
          <SideToolsProvider tools={[]}>
            <CharacterPeek id="character-1" campaignId="campaign-1" />
          </SideToolsProvider>
        </TooltipProvider>
      ),
    },
  ];

  it('shows the used uses in the side panel, without anything to change for someone who may not edit', async () => {
    setUp({ character: { viewerCanEdit: false }, play: { used: { breath: 1 } }, routes: besideThePage });

    const rally = await action('Rally');
    expect(within(rally).getByText('2 of 3 left · Breather')).toBeInTheDocument();
    expect(within(rally).queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('ticks off a use in the side panel', async () => {
    const { user, patches } = setUp({ routes: besideThePage });

    await user.click(within(await action('Rally')).getByRole('checkbox', { name: 'Breath: use 1' }));

    await waitFor(() => expect(patches()).toEqual([{ used: { breath: 1 } }]));
  });
});

const clicked: RollDescription = {
  id: 'main',
  type: 'attack',
  text: '+5',
  modifier: 5,
  dice: '1d20+5',
  damage: [
    { id: 'one', type: 'damage', dice: '1d8+3', text: '1d8+3' },
    { id: 'two', type: 'damage', dice: '1d10+3', text: '1d10+3', label: 'Two-handed', alternative: true },
    { id: 'extra', type: 'damage', dice: '1d6', text: '1d6' },
    { id: 'fixed', type: 'damage', dice: '1d1+3', text: '4' },
  ],
};

const lowered: RollDescription = {
  id: 'low',
  type: 'attack',
  text: '+4',
  modifier: 4,
  dice: '2d20kl1+4',
  damage: [{ id: 'low-hit', type: 'damage', dice: '1d4+1', text: '1d4+1' }],
  circumstance: { tone: 'unfavorable', label: 'Disadvantage', short: 'Dis', reason: 'Smoke' },
};

const armed: SheetAction[] = [
  { id: 'hammer', label: { en: 'Hammer' }, range: { en: '5 ft.' }, rolls: ['main'] },
  { id: 'net', label: { en: 'Net' }, rolls: ['low'] },
];

const columnTitles = (name: string) =>
  within(screen.getByRole('table', { name }))
    .getAllByRole('columnheader')
    .map(({ textContent }) => textContent);

function randomDice(...values: number[]) {
  const queue = [...values];
  return vi.spyOn(crypto, 'getRandomValues').mockImplementation((buffer) => {
    new Uint32Array(buffer!.buffer)[0] = queue.shift()! - 1;
    return buffer;
  });
}

async function shownToast() {
  return (await screen.findByRole('button', { name: 'Dismiss' })).closest('li')!;
}

describe('The attacks of a character', () => {
  afterEach(() => vi.restoreAllMocks());

  it('stand in a table with the columns that have content', async () => {
    const { container } = setUp({ character: calculated(armed, [clicked, lowered]) });

    const hammer = within(await attack('Hammer'));
    expect(columnTitles('Actions')).toEqual(['Name', 'Range', 'Hit', 'Damage']);
    expect(hammer.getByRole('button', { name: 'Roll Hammer, Attack: 1d20+5' })).toHaveTextContent('+5');
    expect(hammer.getByRole('button', { name: 'Roll Hammer, Damage: 1d8+3' })).toHaveTextContent('1d8+3');
    expect(
      hammer.getByRole('button', { name: 'Roll Hammer, Alternative damage Two-handed: 1d10+3' }),
    ).toHaveTextContent('1d10+3');
    expect(hammer.getByText('Two-handed')).toBeInTheDocument();
    expect(hammer.getByRole('button', { name: 'Roll Hammer, Added damage: 1d6' })).toBeInTheDocument();
    expect(hammer.getByText('or')).toBeInTheDocument();
    expect(hammer.getByText('4')).toBeInTheDocument();
    expect(hammer.queryByRole('button', { name: /1d1\+3/ })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('give each check of an action a line of its own', async () => {
    setUp({
      character: calculated(
        [{ id: 'fist', label: { en: 'Fist' }, rolls: ['main', 'grab'] }],
        [clicked, { id: 'grab', type: 'save', text: 'DC 13 Might', label: 'Grab' }],
      ),
    });

    const rows = within(await attack('Fist')).getAllByRole('row');
    expect(rows.map((row) => within(row).getByRole('rowheader').textContent)).toEqual(['Fist', 'Attack', 'Grab']);
    expect(within(rows[2]!).getByText('DC 13 Might')).toBeInTheDocument();
    expect(within(rows[2]!).queryByRole('button')).not.toBeInTheDocument();
  });

  it('show the text of a save that has a modifier, and a dash when it is impossible', async () => {
    const save: RollDescription = { id: 'gust', type: 'save', text: 'DC 13 DEX', modifier: 5 };
    setUp({
      character: calculated(
        [{ id: 'storm', label: { en: 'Storm' }, rolls: ['gust', 'blocked', 'burn'] }],
        [
          save,
          { ...save, id: 'blocked', label: 'Blocked', circumstance: impossible },
          { id: 'burn', type: 'damage', text: '1d10' },
        ],
      ),
    });

    const storm = within(await attack('Storm'));
    expect(
      storm
        .getAllByRole('cell')
        .filter((cell) => cell.dataset.column === 'hit' && cell.textContent !== '')
        .map(({ textContent }) => textContent),
    ).toEqual(['DC 13 DEX', expect.stringMatching(/^—/)]);
  });

  it('rolls with every die and replaces the result with the next roll, without asking the server', async () => {
    randomDice(14, 6);
    const { user, calls } = setUp({ character: calculated(armed, [clicked, lowered]) });
    await attack('Hammer');

    await user.click(screen.getByRole('button', { name: 'Roll Hammer, Attack: 1d20+5' }));
    expect(await shownToast()).toHaveTextContent('Hammer, Attack 1d20+5: 19 · 14');

    screen.getByRole('button', { name: 'Roll Hammer, Damage: 1d8+3' }).focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByText('9', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Dismiss' })).toHaveLength(1);
    expect(await shownToast()).toHaveTextContent('Hammer, Damage 1d8+3: 9 · 6');
    expect(calls).toEqual([]);
  });

  it('says in words which die does not count', async () => {
    randomDice(12, 7);
    const { user } = setUp({ character: calculated(armed, [clicked, lowered]) });
    await attack('Net');

    await user.click(screen.getByRole('button', { name: 'Roll Net, Attack: 2d20kl1+4' }));

    const toast = await shownToast();
    expect(toast).toHaveTextContent('Net, Attack 2d20kl1+4: 11 · 7 (12), 12, does not count');
    expect(within(toast).getByText('(12)')).toHaveAttribute('aria-hidden', 'true');
  });

  it('reads the dice in German', async () => {
    const { container } = setUp({ character: calculated(armed, [clicked, lowered]), locale: Locale.German });

    expect(await screen.findByRole('button', { name: 'Hammer, Angriff würfeln: 1W20+5' })).toBeInTheDocument();
    expect(columnTitles('Aktionen')).toEqual(['Name', 'Reichweite', 'Treffer', 'Schaden']);
    expect(screen.getByRole('button', { name: 'Hammer, Schaden würfeln: 1W8+3' })).toHaveTextContent('1W8+3');
    await expectNoAxeViolations(container);
  });

  it('can be rolled in the side panel', async () => {
    const { user } = setUp({
      character: calculated(armed, [clicked, lowered]),
      routes: [
        {
          path: '*',
          element: (
            <TooltipProvider>
              <SideToolsProvider tools={[]}>
                <CharacterPeek id="character-1" campaignId="campaign-1" />
              </SideToolsProvider>
            </TooltipProvider>
          ),
        },
      ],
    });

    await user.click(await screen.findByRole('button', { name: 'Roll Hammer, Attack: 1d20+5' }));

    expect(await shownToast()).toHaveTextContent('Hammer, Attack 1d20+5');
  });
});

describe('Actions everybody has and marks', () => {
  const entryId = 'cinder-watch:tool:signal-lamp';
  const lamp = entryFixture({
    id: entryId,
    systemId: 'cinder-watch',
    type: 'tool',
    name: 'Signal lamp',
    data: null,
    description: 'It shines far.',
  });

  it('stand in one line, with their text in a popover and a way to the details', async () => {
    const { user, container } = setUp({
      character: calculated(
        [
          { id: 'dash', label: { en: 'Dash' }, general: true, description: { en: 'Move further.' }, entry: entryId },
          { id: 'hide', label: { en: 'Hide' }, general: true },
          { id: 'aid', label: { en: 'Aid' }, general: true, resource: 'none', rolls: ['main'] },
        ],
        [{ id: 'main', type: 'check', text: '+1', modifier: 1, dice: '1d20+1' }],
      ),
      compendium: [lamp],
    });

    const line = await screen.findByRole('list', { name: 'Always available:' });
    expect(
      within(line)
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent),
    ).toEqual(['Dash', 'Hide']);
    expect(await action('Aid')).toBeInTheDocument();

    await user.click(within(line).getByRole('button', { name: 'Dash' }));
    const popover = await screen.findByRole('dialog', { name: 'Dash' });
    expect(within(popover).getByText('Move further.')).toBeInTheDocument();
    expect(await within(popover).findByRole('button', { name: 'Details of Dash' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('explain every mark among the properties and star only the ones with an entry', async () => {
    const { user, container } = setUp({
      character: calculated(
        [
          {
            id: 'hammer',
            label: { en: 'Hammer' },
            rolls: ['main'],
            properties: { en: 'Heavy' },
            marks: [
              { label: { en: 'Versatile' }, description: { en: 'Use both hands.' } },
              { label: { en: 'Beacon' }, entry: entryId },
            ],
          },
        ],
        [clicked],
      ),
      compendium: [lamp],
    });

    const hammer = within(await attack('Hammer'));
    expect(columnTitles('Actions')).toEqual(['Name', 'Hit', 'Damage', 'Properties']);
    expect(hammer.queryByRole('button', { name: 'Mark of Hammer: Versatile' })).not.toBeInTheDocument();
    await user.click(hammer.getByRole('button', { name: 'Versatile' }));
    expect(
      within(await screen.findByRole('dialog', { name: 'Versatile' })).getByText('Use both hands.'),
    ).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(hammer.getByRole('button', { name: 'Mark of Hammer: Beacon' })).toBeInTheDocument();
    expect(hammer.getByRole('button', { name: 'Beacon' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('draws no star on an action that is no attack', async () => {
    setUp({
      character: calculated(
        [{ id: 'flare', label: { en: 'Flare' }, marks: [{ label: { en: 'Beacon' }, entry: entryId }] }],
        [],
      ),
      compendium: [lamp],
    });

    const flare = within(await action('Flare'));
    expect(flare.getByRole('button', { name: 'Beacon' })).toBeInTheDocument();
    expect(flare.queryByRole('button', { name: /^Mark of/ })).not.toBeInTheDocument();
  });

  it('shows the name of a mark whose entry is closed and that it is not available', async () => {
    const { user } = setUp({
      character: calculated(
        [
          {
            id: 'hammer',
            label: { en: 'Hammer' },
            rolls: ['main'],
            marks: [{ label: { en: 'Secret' }, entry: 'cinder-watch:tool:locked' }],
          },
        ],
        [clicked],
      ),
    });

    const hammer = within(await attack('Hammer'));
    await user.hover(hammer.getByRole('button', { name: 'Mark of Hammer: Secret' }));

    const card = (await screen.findByText('This entry is not available.')).parentElement!;
    expect(card).toHaveTextContent('Secret');
  });
});

const drills = 'Drilled tools';

async function dialog(name: string) {
  return within(await screen.findByRole('dialog', { name: `Change ${name}` }));
}

async function openTab(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(await screen.findByRole('tab', { name }));
}

async function pressPencil(user: ReturnType<typeof userEvent.setup>, name: string, tab = 'Features') {
  await openTab(user, tab);
  await user.click(await screen.findByRole('button', { name: `Change ${name}` }));
}

describe('Changing a choice', () => {
  it('offers the marked choices after their rest only, and takes the offer back with the rest', async () => {
    const { user } = setUp({ play: { used: { breath: 1 } } });

    await user.click(await screen.findByRole('button', { name: 'Breather' }));
    expect(await screen.findByRole('button', { name: 'Change Watchword' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: `Change ${drills}` })).not.toBeInTheDocument();

    await user.click(await findUndoButton());
    expect(screen.queryByRole('button', { name: 'Change Watchword' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: "Night's rest" }));
    expect(await screen.findByRole('button', { name: `Change ${drills}` })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change Watchword' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: `Keep ${drills}` }));
    expect(screen.queryByRole('button', { name: `Change ${drills}` })).not.toBeInTheDocument();
  });

  it('saves the new choice, follows it on the sheet and undoes it', async () => {
    const { user, changes } = setUp();

    await pressPencil(user, 'Watchword');
    const shown = await dialog('Watchword');
    expect(shown.getByText(/normally changes after: Breather/)).toBeInTheDocument();
    await user.click(await shown.findByRole('radio', { name: /Keen/ }));
    await user.click(shown.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await openTab(user, 'Deeds');
    expect(await screen.findByText('You steady one ally with a calm word.')).toBeInTheDocument();

    const toast = (await screen.findByText('Watchword changed')).closest('li')!;
    await user.click(await findUndoButton(toast));
    expect(await screen.findByText('You steady two allies with a calm word.')).toBeInTheDocument();
    expect(changes()).toEqual([
      { key: 'create#watchword', selection: { options: ['keen'] } },
      { key: 'create#watchword', selection: { options: ['steady'] } },
    ]);
  });

  it('keeps another dialog open when an earlier save finishes', async () => {
    const { promise, resolve } = deferred<void>();
    const { user } = setUp({ untilAnswered: promise });

    await pressPencil(user, 'Watchword');
    const first = await dialog('Watchword');
    await user.click(await first.findByRole('radio', { name: /Keen/ }));
    await user.click(first.getByRole('button', { name: 'Save' }));
    await user.click(first.getByRole('button', { name: 'Cancel' }));

    await pressPencil(user, drills);
    const second = await dialog(drills);
    await user.click(await second.findByRole('checkbox', { name: /Fire hook/ }));
    resolve();

    expect(await screen.findByText('Watchword changed')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: `Change ${drills}` })).toBeInTheDocument();
    expect(second.getByRole('checkbox', { name: /Fire hook/ })).not.toBeChecked();
  });

  it('shows what the rule system refuses at the choice and saves nothing', async () => {
    const { user, changes } = setUp();

    await pressPencil(user, drills);
    const shown = await dialog(drills);
    await user.click(await shown.findByRole('checkbox', { name: /Fire hook/ }));
    await user.click(shown.getByRole('button', { name: 'Save' }));

    expect(await shown.findByText('Drill exactly two tools.')).toBeInTheDocument();
    expect(changes()).toEqual([]);
  });

  it('keeps the dialog and its input when the server refuses', async () => {
    const { user, fail } = setUp();
    fail.set('changeCharacterChoices', 'The server refuses this.');

    await pressPencil(user, 'Watchword');
    const shown = await dialog('Watchword');
    await user.click(await shown.findByRole('radio', { name: /Keen/ }));
    await user.click(shown.getByRole('button', { name: 'Save' }));

    expect(await shown.findByText('The server refuses this.')).toBeInTheDocument();
    expect(shown.getByRole('radio', { name: /Keen/ })).toBeChecked();
  });

  it('says that the plugin stopped in the browser and saves nothing', async () => {
    const abort = new PluginError(PluginErrorKind.MemoryLimit, 'cinder-watch', 'validateStep', 'x', [], failedPlugin);
    const { user, changes } = setUp({ validateStep: () => Promise.reject(abort) });

    await pressPencil(user, 'Watchword');
    const shown = await dialog('Watchword');
    await user.click(await shown.findByRole('radio', { name: /Keen/ }));
    await user.click(shown.getByRole('button', { name: 'Save' }));

    expect(await shown.findByRole('alert')).toHaveTextContent(
      'The rule plugin Reed Rules 1.2.0 could not finish the check. This is not because of your input.',
    );
    expect(changes()).toEqual([]);
  });

  it.each<[string, Partial<CharacterFixture>]>([
    [
      'an open draft',
      {
        draft: {
          __typename: 'WorkflowDraft',
          workflowId: 'level-up',
          stepId: 'review',
          state: JSON.stringify(warden),
          kept: null,
          previousLevel: null,
        },
      },
    ],
    ['a dead character', { status: 'DEAD' }],
  ])('offers no change with %s', async (_, character) => {
    const { options } = setUp({ character });

    await attack('Fire hook');
    await openTab(userEvent.setup(), 'Features');

    expect(screen.queryByRole('button', { name: `Change ${drills}` })).not.toBeInTheDocument();
    expect(options).not.toHaveBeenCalled();
  });

  it('offers no choice of a step that is hidden for the character', async () => {
    const workflows = watch.pack.workflows!.map((workflow) => ({
      ...workflow,
      steps: workflow.steps.map((step) =>
        step.id === 'habits' ? { ...step, when: { value: 'level', min: 2 } } : step,
      ),
    }));
    const { user } = setUp({ bundle: { ...watch, pack: { ...watch.pack, workflows } } });

    await pressPencil(user, drills);

    expect(await dialog(drills)).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Change Watchword', hidden: true })).not.toBeInTheDocument();
  });

  it('does not ask a plugin of an earlier version for its options', async () => {
    const { options } = setUp({ bundle: { ...watch, manifest: { ...watch.manifest, api: '1.22' } } });

    await attack('Fire hook');

    expect(options).not.toHaveBeenCalled();
  });

  it('speaks German', async () => {
    const { user, container } = setUp({ locale: Locale.German });

    expect(await screen.findByRole('radio', { name: 'Begrenzt nutzbar' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Andere' })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Merkmale' }));
    await user.click(await screen.findByRole('button', { name: 'Losung ändern' }));
    const shown = within(await screen.findByRole('dialog', { name: 'Losung ändern' }));
    await shown.findByRole('radio', { name: /Wachsam/ });
    await expectNoAxeViolations(container.ownerDocument.body);
  });

  it('gives the keyboard back to the button that opened the dialog', async () => {
    const { user } = setUp();
    await openTab(user, 'Features');
    const button = await screen.findByRole('button', { name: 'Change Watchword' });

    button.focus();
    await user.keyboard('{Enter}');
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');

    await waitFor(() => expect(button).toHaveFocus());

    await openTab(user, 'Deeds');
    await user.click(screen.getByRole('button', { name: 'Breather' }));
    const offered = await screen.findByRole('button', { name: 'Change Watchword' });
    offered.focus();
    await user.keyboard('{Enter}');
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');

    await waitFor(() => expect(offered).toHaveFocus());

    await user.keyboard('{Enter}');
    const shown = await dialog('Watchword');
    await user.click(await shown.findByRole('radio', { name: /Keen/ }));
    await user.click(shown.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Breather' })).toHaveFocus());
  });
});

const learned: CharacterDraft = {
  ...warden,
  choices: {
    ...warden.choices,
    'cinder-watch:calling:warden#calls': { options: ['fire', 'water'] },
    'cinder-watch:calling:warden#spare-call': { options: ['roof'] },
    'cinder-watch:calling:warden#oath': { options: ['teaching'] },
    'cinder-watch:calling:warden#lesson': { options: ['knots'] },
  },
};

async function open(name: string, state: CharacterDraft = learned, more: SetUp = {}) {
  const app = setUp({ ...more, character: { state: JSON.stringify(state), ...more.character } });
  await pressPencil(app.user, name);
  return { ...app, shown: await dialog(name) };
}

function withChoices(change: (choice: Choice) => Choice | Choice[]): PluginBundle {
  const entries = watch.pack.entries.map((entry) =>
    entry.choices ? { ...entry, choices: entry.choices.flatMap(change) } : entry,
  );
  return { ...watch, pack: { ...watch.pack, entries } };
}

const save = 'Save';
const spareKey = 'cinder-watch:calling:warden#spare-call';
const oathKey = 'cinder-watch:calling:warden#oath';
const lessonKey = 'cinder-watch:calling:warden#lesson';

describe('Changing the choices of a feature', () => {
  it('shows a list of two choices as one selection and saves each pick where it belongs', async () => {
    const { user, shown, changes } = await open('Bell calls');

    expect(await shown.findByText('3 of 3 chosen')).toBeInTheDocument();
    await user.click(shown.getByRole('checkbox', { name: /Roof call/ }));
    await user.click(shown.getByRole('checkbox', { name: /Child call/ }));
    await user.click(shown.getByRole('button', { name: save }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(changes()).toEqual([{ key: spareKey, selection: { options: ['child'] } }]);
  });

  it('limits the change after a rest to its amount and says why', async () => {
    const { user } = setUp({ character: { state: JSON.stringify(learned) } });

    await user.click(await screen.findByRole('button', { name: 'Breather' }));
    await user.click(await screen.findByRole('button', { name: 'Change Bell calls' }));
    const shown = await dialog('Bell calls');
    await user.click(await shown.findByRole('checkbox', { name: /Fire call/ }));
    await user.click(shown.getByRole('checkbox', { name: /Child call/ }));
    await user.click(shown.getByRole('checkbox', { name: /Water call/ }));

    const reason = 'Only 1 new pick is possible on this occasion.';
    const rest = shown.getByRole('checkbox', { name: /Rest call/ });
    expect(rest).toHaveAttribute('aria-disabled', 'true');
    expect(rest).toHaveAccessibleDescription(expect.stringContaining(reason));
    expect(shown.getByRole('checkbox', { name: /Water call/ })).not.toHaveAttribute('aria-disabled', 'true');
    expect(shown.getByRole('checkbox', { name: /Fire call/ })).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('keeps a gap of a list apart from the change after a rest', async () => {
    const choices = { ...learned.choices };
    delete choices[spareKey];
    const { user, changes } = setUp({
      character: { state: JSON.stringify({ ...learned, choices }) },
      validateStep: () => Promise.resolve([]),
    });

    await user.click(await screen.findByRole('button', { name: 'Breather' }));
    await user.click(await screen.findByRole('button', { name: 'Change Bell calls' }));
    const change = await dialog('Bell calls');
    expect(await change.findByText('2 of 2 chosen')).toBeInTheDocument();
    await user.click(change.getByRole('checkbox', { name: /Fire call/ }));
    await user.click(change.getByRole('checkbox', { name: /Rest call/ }));
    await user.click(change.getByRole('button', { name: save }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const toast = (await screen.findAllByText('Bell calls changed')).at(-1)!.closest('li')!;
    await user.click(await findUndoButton(toast));

    const notice = await screen.findByRole('status', { name: 'Something is still to choose' });
    await user.click(within(notice).getByRole('button', { name: 'Choose Spare call' }));
    const fill = within(await screen.findByRole('dialog', { name: 'Choose Spare call' }));
    await user.click(await fill.findByRole('radio', { name: /Child call/ }));
    await user.click(fill.getByRole('button', { name: save }));

    expect(await screen.findByText('Spare call chosen')).toBeInTheDocument();
    expect(changes()).toEqual([
      { key: 'cinder-watch:calling:warden#calls', selection: { options: ['water', 'rest'] } },
      { key: 'cinder-watch:calling:warden#calls', selection: { options: ['fire', 'water'] } },
      { key: spareKey, selection: { options: ['child'] } },
    ]);
  });

  it('opens the follow-up of a newly picked option and removes the one of the former', async () => {
    const { user, shown, changes } = await open('Oath');

    await shown.findByRole('radio', { name: /Silence/ });
    expect(shown.queryByText('Lesson')).not.toBeInTheDocument();
    await user.click(shown.getByRole('radio', { name: /Silence/ }));
    await user.click(shown.getByRole('button', { name: save }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(changes()).toEqual([
      { key: oathKey, selection: { options: ['silence'] } },
      { key: lessonKey, selection: null },
    ]);

    const toast = (await screen.findByText('Oath changed')).closest('li')!;
    await user.click(await findUndoButton(toast));

    await waitFor(() => expect(changes()).toHaveLength(4));
    expect(changes().slice(2)).toEqual([
      { key: oathKey, selection: { options: ['teaching'] } },
      { key: lessonKey, selection: { options: ['knots'] } },
    ]);
  });

  it('keeps the follow-up of an option that is picked again', async () => {
    const { user, shown, changes } = await open('Oath');

    await user.click(await shown.findByRole('radio', { name: /Silence/ }));
    await user.click(shown.getByRole('radio', { name: /Teaching/ }));
    await user.click(shown.getByRole('button', { name: save }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(changes()).toEqual([]);
  });

  it('asks for a required follow-up and saves it together with its opener', async () => {
    const state: CharacterDraft = { ...learned, choices: { ...learned.choices, [oathKey]: { options: ['silence'] } } };
    delete state.choices[lessonKey];
    const { user, shown, changes, calls } = await open('Oath', state);

    await user.click(await shown.findByRole('radio', { name: /Teaching/ }));
    const ladders = await shown.findByRole('radio', { name: /Ladders/ });
    await user.click(shown.getByRole('button', { name: save }));
    expect(await shown.findByText('Choose the lesson you teach.')).toBeInTheDocument();
    expect(changes()).toEqual([]);

    await user.click(ladders);
    await user.click(shown.getByRole('button', { name: save }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(calls.filter(({ name }) => name === 'changeCharacterChoices')).toHaveLength(1);
    expect(changes()).toEqual([
      { key: oathKey, selection: { options: ['teaching'] } },
      { key: lessonKey, selection: { options: ['ladders'] } },
    ]);
  });

  it('removes a changeable follow-up together with its opener', async () => {
    const bundle = withChoices((choice) =>
      choice.id === 'oath' && choice.type === 'pick'
        ? {
            ...choice,
            options: choice.options!.map((option) => ({
              ...option,
              grants: option.grants?.map((grant) =>
                grant.type === 'choice' && grant.choice.type === 'pick'
                  ? { ...grant, choice: { ...grant.choice, changeAt: ['night'] } }
                  : grant,
              ),
            })),
          }
        : choice,
    );
    const { user, changes } = setUp({ character: { state: JSON.stringify(learned) }, bundle });
    await pressPencil(user, 'Oath');
    const shown = await dialog('Sworn oath');

    expect(await shown.findByRole('radio', { name: /Knots/ })).toBeInTheDocument();
    await user.click(shown.getByRole('radio', { name: /Silence/ }));
    await waitFor(() => expect(shown.queryByRole('radio', { name: /Knots/ })).not.toBeInTheDocument());
    await user.click(shown.getByRole('button', { name: save }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(changes()).toEqual([
      { key: oathKey, selection: { options: ['silence'] } },
      { key: lessonKey, selection: null },
    ]);
  });

  it('changes after a rest only the choices of a list that change at this rest', async () => {
    const bundle = withChoices((choice) =>
      choice.id === 'spare-call' ? ({ ...choice, changes: [{ at: 'night' }] } as Choice) : choice,
    );
    const { user } = setUp({ character: { state: JSON.stringify(learned) }, bundle });

    await user.click(await screen.findByRole('button', { name: 'Breather' }));
    await user.click(await screen.findByRole('button', { name: 'Change Bell calls' }));

    expect(await (await dialog('Bell calls')).findByText('2 of 2 chosen')).toBeInTheDocument();
  });

  it('offers the marked choices after a rest that shows first what it gives back', async () => {
    const { user, patches } = setUp({ character: { state: JSON.stringify(learned) }, play: { used: { flares: 3 } } });
    const flare = await action('Signal flare');
    expect(flare).toHaveTextContent("0 of 3 left · Breather: 1 · Night's rest: all");

    await user.click(screen.getByRole('button', { name: 'Breather' }));
    const shown = await screen.findByRole('dialog', { name: 'Breather' });
    expect(within(shown).getByRole('region', { name: 'You get back' })).toHaveTextContent(
      'Signal flaresChosen: Fire hook, Ember sling.1',
    );
    await user.click(within(shown).getByRole('button', { name: 'Rest' }));

    expect(await screen.findByRole('button', { name: 'Change Watchword' })).toBeInTheDocument();
    await waitFor(() => expect(patches()).toEqual([{ used: { flares: 2 } }]));
  });

  it('keeps what was chosen, without a pencil, when the plugin cannot say what it offers', async () => {
    const failed = Promise.reject(new Error('stopped'));
    failed.catch(() => undefined);
    const { user, options } = setUp({ character: { state: JSON.stringify(learned) }, optionsOf: () => failed });
    await openTab(user, 'Features');
    await waitFor(() => expect(options).toHaveBeenCalled());
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(screen.getByRole('listitem', { name: 'Bell calls' })).toHaveTextContent('Fire call');
    expect(screen.queryByRole('button', { name: /^Change / })).not.toBeInTheDocument();
  });

  it('says in the dialog that the options could not be loaded', async () => {
    const plugin = createTestPluginHost([watch]);
    let isStopped = false;
    const { user } = setUp({
      character: { state: JSON.stringify(learned) },
      optionsOf: (...call) => (isStopped ? Promise.reject(new Error('stopped')) : plugin.options(...call)),
    });
    await openTab(user, 'Features');
    const button = await screen.findByRole('button', { name: 'Change Oath' });
    isStopped = true;
    await user.click(button);

    const shown = await dialog('Oath');
    expect(await shown.findByText('The options could not be loaded')).toBeInTheDocument();
    expect(shown.queryByText('Loading')).not.toBeInTheDocument();
    expect(shown.getByRole('button', { name: save })).toBeDisabled();
  });

  it('brings back with undo what the server removed by itself', async () => {
    const state = { ...learned, choices: { ...learned.choices, 'create#motto': { options: ['last-out'] } } };
    const { user, shown, changes, closes } = await open('Motto', state);
    closes.add('create#home');

    await user.click(await shown.findByRole('radio', { name: /First one up/ }));
    await user.click(shown.getByRole('button', { name: save }));
    const toast = (await screen.findByText('Motto changed')).closest('li')!;
    await user.click(await findUndoButton(toast));

    await waitFor(() => expect(changes().length).toBeGreaterThan(1));
    expect(changes().slice(1)).toEqual([
      { key: 'create#motto', selection: { options: ['last-out'] } },
      { key: 'create#home', selection: { options: ['tower'] } },
    ]);
  });

  it('does not bring back with undo what an earlier change removed', async () => {
    const { promise, resolve } = deferred<void>();
    const state = { ...learned, choices: { ...learned.choices, 'create#motto': { options: ['last-out'] } } };
    const { user, shown, changes, closes } = await open('Motto', state, { untilAnswered: promise });
    closes.add('create#home');
    await user.click(await shown.findByRole('radio', { name: /First one up/ }));
    await user.click(shown.getByRole('button', { name: save }));
    await user.click(shown.getByRole('button', { name: 'Cancel' }));

    const earlierToasts = screen.queryAllByText('Oath changed');
    const newToast = () => screen.queryAllByText('Oath changed').find((toast) => !earlierToasts.includes(toast));
    await pressPencil(user, 'Oath');
    const second = await dialog('Oath');
    await user.click(await second.findByRole('radio', { name: /Silence/ }));
    await user.click(second.getByRole('button', { name: save }));
    await waitFor(() => expect(second.getByRole('button', { name: save })).toHaveAttribute('aria-busy', 'true'));
    resolve();
    await waitFor(() => expect(newToast()).toBeDefined());
    const sent = changes().length;
    await user.click(await findUndoButton(newToast()!.closest('li')!));

    await waitFor(() => expect(changes().length).toBeGreaterThan(sent));
    expect(changes().slice(sent)).toEqual([
      { key: oathKey, selection: { options: ['teaching'] } },
      { key: lessonKey, selection: { options: ['knots'] } },
    ]);
  });

  it('leaves another dialog and the offer after a rest alone when a former save finds no change', async () => {
    const plugin = createTestPluginHost([watch]);
    const { promise, resolve } = deferred<void>();
    let isWaiting = false;
    const { user } = setUp({
      character: { state: JSON.stringify(learned) },
      optionsOf: async (...call) => {
        await (isWaiting ? promise : undefined);
        return plugin.options(...call);
      },
    });
    await user.click(await screen.findByRole('button', { name: 'Breather' }));
    await user.click(await screen.findByRole('button', { name: 'Change Watchword' }));
    const first = await dialog('Watchword');
    await first.findByRole('radio', { name: /Keen/ });
    isWaiting = true;
    await user.click(first.getByRole('button', { name: save }));
    await user.click(first.getByRole('button', { name: 'Cancel' }));

    await pressPencil(user, 'Oath');
    const second = await dialog('Oath');
    resolve();
    await act(() => new Promise((done) => setTimeout(done, 50)));

    expect(await second.findByRole('radio', { name: /Silence/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keep Watchword', hidden: true })).toBeInTheDocument();
  });

  it('lets a kept pick of every choice of a list be picked again', async () => {
    const lance = 'cinder-watch:tool:ash-lance';
    const spareDrill = 'cinder-watch:calling:warden#spare-drill';
    const bundle = withChoices((choice) =>
      choice.id === 'drills' && choice.type === 'pick'
        ? [
            { ...choice, list: 'drills' },
            { ...choice, list: 'drills', id: 'spare-drill', count: 1 },
          ]
        : choice,
    );
    const state: CharacterDraft = { ...learned, choices: { ...learned.choices, [spareDrill]: { entries: [lance] } } };
    const kept = { entries: [], choices: { [spareDrill]: { entries: [lance] } } };
    const { user, shown } = await open(drills, state, { bundle, character: { keptChoices: JSON.stringify(kept) } });

    await user.click(await shown.findByRole('checkbox', { name: /Ash lance/ }));

    expect(shown.getByRole('checkbox', { name: /Ash lance/ })).not.toBeChecked();
    expect(shown.getByRole('checkbox', { name: /Ash lance/ })).not.toHaveAttribute('aria-disabled', 'true');
    await user.click(shown.getByRole('button', { name: /^Not available/ }));
    expect(shown.getByRole('checkbox', { name: /Storm lantern/ })).toHaveAttribute('aria-disabled', 'true');
  });

  it('does not take back a change that arrives while the dialog is open', async () => {
    const { promise, resolve } = deferred<void>();
    const { user, changes, shown: first } = await open(drills, learned, { untilAnswered: promise });
    await user.click(await first.findByRole('checkbox', { name: /Fire hook/ }));
    await user.click(first.getByRole('checkbox', { name: /Smoke pot/ }));
    await user.click(first.getByRole('button', { name: save }));
    await user.click(first.getByRole('button', { name: 'Cancel' }));

    await pressPencil(user, 'Oath');
    const second = await dialog('Oath');
    await user.click(await second.findByRole('radio', { name: /Silence/ }));
    resolve();
    await screen.findByText(`${drills} changed`);
    await user.click(second.getByRole('button', { name: save }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(changes().map(({ key }) => key)).toEqual(['cinder-watch:calling:warden#drills', oathKey, lessonKey]);
  });

  it('offers no choice that changes at a level-up only', async () => {
    const trade = { entries: ['cinder-watch:feature:knot-lore'] };
    const { user } = setUp({
      character: {
        state: JSON.stringify({
          ...learned,
          choices: { ...learned.choices, 'cinder-watch:calling:warden#trade': trade },
        }),
      },
    });

    await openTab(user, 'Features');
    await screen.findByRole('button', { name: 'Change Bell calls' });

    expect(
      screen
        .getAllByRole('button', { name: /^Change / })
        .map((button) => button.getAttribute('aria-label'))
        .sort(),
    ).toEqual(['Change Bell calls', 'Change Drilled tools', 'Change Oath', 'Change Watchword']);
  });
});
