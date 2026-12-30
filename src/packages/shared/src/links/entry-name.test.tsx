import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterAll, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { Entry, PluginPack } from '@lorewyrm/plugin-api';

import { TextWidget } from '../character-sheet/widgets/text-widget';
import type { WidgetProps } from '../character-sheet/widgets/widget-props';
import { CompendiumPeek } from '../compendium/compendium-peek';
import { CompendiumPeekContext } from '../compendium/compendium-peek-context';
import { EntryDetailsTable } from '../compendium/entry-details-table';
import { EntryFacts } from '../compendium/entry-facts';
import { MonsterStatblock } from '../compendium/monster-statblock';
import { LootList } from '../loot/loot-list';
import { packFind } from '../rule-engine/pack-find';
import type { PluginHost } from '../rule-engine/plugin-host';
import { createRuleEntries, type RuleEntryLoader } from '../rule-engine/rule-entries/create-rule-entries';
import { RuleEntriesContext } from '../rule-engine/rule-entries/rule-entries-context';
import { SideToolsProvider } from '../side-tools/side-tools-provider';
import { createFixtureApi } from '../test/api-fixtures';
import { compendiumQueries, emberDart, type EntryFixture } from '../test/compendium-fixtures';
import { renderApp } from '../test/render-app';
import { createTestPluginHost } from '../test/test-plugin-host';
import { OptionPicker } from '../workflows/option-picker';
import { LinkScopeKind } from './can-link';
import { CharacterLinkIndex } from './character-link-index';
import { EntryName } from './entry-name';
import { LinkScope } from './link-scope';
import { PluginText } from './plugin-text';

const packed = (id: string, name: string, description: string) =>
  ({ id, type: 'spell', name: { en: name }, description: { en: description } }) as unknown as Entry;
const pack = {
  entries: [
    packed('x:spell:reed', 'Reed Song', 'A tune of the marsh.'),
    packed('x:spell:hidden', 'Hidden Verse', 'An old text.'),
    packed('x:spell:echo', 'Echo Song', 'Echo Song repeats Reed Song.'),
    packed('x:spell:ranged', 'Far Song', '**Range:** Far away\n\nA tune over the hills.'),
    { id: 'x:spell:bare', type: 'spell', name: { en: 'Bare Rune' } } as Entry,
    { id: 'x:spell:plain', type: 'spell', name: { en: 'Plain Rune' }, replaces: ['x:spell:old-plain'] } as Entry,
    { ...packed('x:spell:tide', 'Tide Call', 'Calls the water.'), replaces: ['x:spell:former'] },
    packed('x:spell:lit', 'Lit Song', '**Traits:** Glow, old\n\n**Look:** Glow\n\nIts Glow is warm.'),
  ],
  entryViews: {
    spell: { facts: [{ id: 'traits', label: { en: 'Traits', de: 'Merkmale' }, path: 'traits', format: 'flags' }] },
  },
} as unknown as PluginPack;
const facet = (label: string, ...values: string[]) => ({
  __typename: 'EntryFacet',
  key: label.toLowerCase(),
  label,
  values,
});
const target = (entryId: string, name: string) => ({
  __typename: 'CompendiumLinkTarget',
  entryId,
  replacedIds: [],
  type: 'spell',
  name,
});
const closed = packed('x:spell:hidden', 'Hidden Verse', 'The secret words.');

const loader: RuleEntryLoader = {
  byFilter: async () => [],
  byIds: async (ids) => (ids.includes(closed.id) ? [{ entry: closed, isOpen: false, isInCompendium: true }] : []),
};

type Options = {
  hasPeek?: boolean;
  entry?: EntryFixture;
  isOldServer?: boolean;
  describeOptions?: PluginHost['describeOptions'];
};

async function setUp(
  content: ReactNode,
  { hasPeek = true, entry = emberDart, isOldServer = false, describeOptions }: Options = {},
) {
  const open = vi.fn();
  const entries = createRuleEntries(pack, loader, new Map(), describeOptions ? 'x@1.0.0' : null);
  await entries.load([closed.id]);
  const answer = compendiumQueries([entry]);
  const fetchGraphQL = createFixtureApi({
    onQuery: (name, variables) => {
      if (name !== 'characterLinkIndexQuery') {
        return answer(name, variables);
      }
      if (isOldServer) {
        throw new Error('Cannot query field "compendiumLinkTargets" on type "Query".');
      }
      return {
        compendiumLinkTargets: [
          target(emberDart.id, 'Ember Dart'),
          target('x:spell:former', 'Tide Call'),
          {
            ...target('x:rule:gleam', 'Gleaming'),
            texts: [{ language: 'en', name: 'Gleaming', wordForms: ['Gleaming Edge'], listForms: ['Glow'] }],
          },
        ],
      };
    },
  });
  const app = renderApp({
    fetchGraphQL,
    createPluginHost: () => createTestPluginHost(describeOptions ? { describeOptions } : {}),
    routes: [
      {
        path: '/',
        element: (
          <RuleEntriesContext value={entries}>
            <CompendiumPeekContext value={hasPeek ? { campaignId: null, open } : null}>
              <main>
                <p>ready</p>
                {content}
              </main>
            </CompendiumPeekContext>
          </RuleEntriesContext>
        ),
      },
    ],
  });
  await screen.findByText('ready');
  const queries = () => fetchGraphQL.mock.calls.map(([{ query }]) => /query (\w+)/.exec(query)?.[1]);

  return { ...app, open, queries, user: userEvent.setup() };
}

const linked = (children: string, self?: string) => (
  <CharacterLinkIndex systemId="x" campaignId={null} pack={pack}>
    <PluginText self={self}>{children}</PluginText>
  </CharacterLinkIndex>
);
const name = <EntryName entryId={emberDart.id}>Ember Dart</EntryName>;

// Why: a click leaves a timer of the hover card behind that unmounting does not clear, and it needs the window.
afterAll(() => new Promise((resolve) => setTimeout(resolve, 400)));

describe('EntryName', () => {
  it('opens the details on a click and on Enter and leaves no card behind a click', async () => {
    const { user, open, queries } = await setUp(name);
    const button = screen.getByRole('button', { name: 'Ember Dart' });

    await user.click(button);
    await act(() => new Promise((resolve) => setTimeout(resolve, 400)));
    expect(open).toHaveBeenCalledWith(emberDart.id);

    await user.keyboard('{Enter}');
    expect(open).toHaveBeenCalledTimes(2);
    expect(queries()).toContain('entrySummaryCompendiumQuery');
  });

  it('shows the card on keyboard focus', async () => {
    const { user } = await setUp(name);

    await user.tab();

    expect(await screen.findByText('You hurl a mote of fire.')).toBeInTheDocument();
    await expectNoAxeViolations(document.body);
  });

  it('shows no card when a click gives the focus', async () => {
    const { queries } = await setUp(name);
    const button = screen.getByRole('button', { name: 'Ember Dart' });
    const matches = button.matches.bind(button);
    vi.spyOn(button, 'matches').mockImplementation((selector) => selector !== ':focus-visible' && matches(selector));

    await act(async () => {
      button.focus();
      await new Promise((resolve) => setTimeout(resolve, 400));
    });

    expect(queries()).not.toContain('entrySummaryCompendiumQuery');
  });

  it.each([
    ['its summary', { summary: 'A spark.', summaryLanguage: 'en' }, 'A spark.'],
    ['the start of its description without a summary', {}, 'You hurl a mote of fire.'],
    ['its summary next to facts alone', { description: '**Range** 60 ft', summary: 'A spark.' }, 'A spark.'],
  ])('shows on the card %s', async (_, texts, shown) => {
    const { user } = await setUp(name, { entry: { ...emberDart, ...texts } });

    await user.hover(screen.getByRole('button', { name: 'Ember Dart' }));

    expect(await screen.findByText(shown)).toBeInTheDocument();
    if (shown === 'A spark.') {
      expect(screen.queryByText(/You hurl/)).not.toBeInTheDocument();
    }
  });

  it('shows the same card for an entry in loot', async () => {
    const { user } = await setUp(
      <LootList
        items={[
          { key: 'a', entryId: emberDart.id, name: 'Ember Dart', text: null, rarity: null, count: 1, carriers: null },
        ]}
      />,
      { entry: { ...emberDart, summary: 'A spark.' } },
    );

    await user.hover(screen.getByRole('button', { name: 'Ember Dart' }));

    expect(await screen.findByText('A spark.')).toBeInTheDocument();
  });

  it('shows only the name of a closed entry', async () => {
    const { user } = await setUp(<EntryName entryId={closed.id}>Hidden Verse</EntryName>, {
      entry: { ...emberDart, id: closed.id, name: 'Hidden Verse', restricted: true },
    });

    await user.hover(screen.getByRole('button', { name: 'Hidden Verse' }));

    expect(await screen.findByText('This entry is not available.')).toBeInTheDocument();
    expect(screen.queryByText('The secret words.')).not.toBeInTheDocument();
  });

  it('explains an entry that only the pack knows', async () => {
    const { user } = await setUp(<EntryName entryId="x:spell:reed">Reed Song</EntryName>);

    await user.hover(screen.getByRole('button', { name: 'Reed Song' }));

    expect(await screen.findByText('A tune of the marsh.')).toBeInTheDocument();
  });

  it('keeps the facts of an entry that only the pack knows', async () => {
    const { user } = await setUp(<EntryName entryId="x:spell:ranged">Far Song</EntryName>);

    await user.hover(screen.getByRole('button', { name: 'Far Song' }));

    expect(await screen.findByText('A tune over the hills.')).toBeInTheDocument();
    expect(screen.getByRole('term')).toHaveTextContent('Range');
    expect(screen.getByRole('definition')).toHaveTextContent('Far away');
  });

  describe('without a text and facets', () => {
    const bare = { ...emberDart, description: null, facets: [] };
    const describeOptions = () =>
      vi.fn<PluginHost['describeOptions']>(async (_, { entries }) =>
        Object.fromEntries(
          entries.map((id) => [id, { subtitle: '2d6 fire · Heavy', facts: [{ label: 'Reach', text: 'Long' }] }]),
        ),
      );

    it.each([
      ['the compendium', bare, name, 'Ember Dart'],
      ['the pack', emberDart, <EntryName entryId="x:spell:bare">Bare Rune</EntryName>, 'Bare Rune'],
    ])('shows what the plugin says about an entry of %s', async (_, entry, content, label) => {
      const { user } = await setUp(content, { entry, describeOptions: describeOptions() });

      await user.hover(screen.getByRole('button', { name: label }));

      expect(await screen.findByText('2d6 fire · Heavy')).toBeInTheDocument();
      expect(screen.getByRole('term')).toHaveTextContent('Reach');
      expect(screen.getByRole('definition')).toHaveTextContent('Long');
      expect(screen.queryByText('No short version yet.')).not.toBeInTheDocument();
      await expectNoAxeViolations(document.body);
    });

    it.each([
      ['the plugin says nothing', () => Promise.resolve({})],
      ['the plugin fails', () => Promise.reject(new Error('stopped'))],
      ['no character is around', undefined],
    ])('says that there is no text when %s', async (_, answer) => {
      const { user } = await setUp(name, { entry: bare, describeOptions: answer });

      await user.hover(screen.getByRole('button', { name: 'Ember Dart' }));

      expect(await screen.findByText('No short version yet.')).toBeInTheDocument();
    });

    it('does not ask the plugin about a closed entry', async () => {
      const asked = describeOptions();
      const { user } = await setUp(<EntryName entryId={closed.id}>Hidden Verse</EntryName>, {
        entry: { ...bare, id: closed.id, name: 'Hidden Verse' },
        describeOptions: asked,
      });

      await user.hover(screen.getByRole('button', { name: 'Hidden Verse' }));

      expect(await screen.findByText('This entry is not available.')).toBeInTheDocument();
      expect(asked).not.toHaveBeenCalled();
    });
  });

  it('is no control as a label', async () => {
    const { user } = await setUp(
      <EntryName entryId={emberDart.id} as="label">
        Ember Dart
      </EntryName>,
    );

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    await user.hover(screen.getByText('Ember Dart'));
    expect(await screen.findByText('You hurl a mote of fire.')).toBeInTheDocument();
  });

  it('renders only its content and asks nothing without a way to the details', async () => {
    const { queries } = await setUp(
      <>
        {name}
        <PluginText>Casts Ember Dart.</PluginText>
      </>,
      { hasPeek: false },
    );

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveTextContent('Casts Ember Dart.');
    expect(queries()).not.toContain('entrySummaryCompendiumQuery');
  });
});

describe('the details of an entry', () => {
  const bare = { ...emberDart, description: null, facets: [] };
  const facts = ['Reach', 'Weight', 'Grip', 'Price', 'Mastery'].map((label) => ({ label, text: `${label} text` }));
  const describeOptions = () =>
    vi.fn<PluginHost['describeOptions']>(async (_, { entries }) =>
      Object.fromEntries(entries.map((id) => [id, { subtitle: '2d6 fire · Heavy', facts }])),
    );
  const details = (id: string) => (
    <SideToolsProvider tools={[]}>
      <CompendiumPeek id={id} campaignId={null} />
    </SideToolsProvider>
  );

  it.each([
    ['the compendium with rolls', bare, emberDart.id],
    ['the pack', emberDart, 'x:spell:bare'],
  ])('show all the plugin says about an entry of %s without a text', async (_, entry, id) => {
    await setUp(details(id), { entry, describeOptions: describeOptions() });

    expect(await screen.findByText('2d6 fire · Heavy')).toBeInTheDocument();
    facts.forEach(({ text }) => expect(screen.getByText(text)).toBeInTheDocument());
    expect(screen.queryByText('No short version yet.')).not.toBeInTheDocument();
    await expectNoAxeViolations(document.body);
  });

  it('say that an entry of the pack has no text when the plugin says nothing', async () => {
    await setUp(details('x:spell:bare'), { describeOptions: () => Promise.resolve({}) });

    expect(await screen.findByText('No short version yet.')).toBeInTheDocument();
  });

  it('add nothing to an entry of the compendium when the plugin says nothing', async () => {
    const asked = vi.fn<PluginHost['describeOptions']>().mockResolvedValue({});
    await setUp(details(emberDart.id), { entry: bare, describeOptions: asked });

    await screen.findByRole('heading', { name: 'Rolls' });
    await waitFor(() => expect(asked).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByRole('status', { name: 'Loading' })).not.toBeInTheDocument());
    expect(screen.queryByText('No short version yet.')).not.toBeInTheDocument();
  });

  it('ask the plugin nothing about an entry with a text or a closed one', async () => {
    const asked = describeOptions();
    await setUp(
      <>
        {details(emberDart.id)}
        {details(closed.id)}
      </>,
      { describeOptions: asked },
    );

    expect(await screen.findByText('You hurl a mote of fire.')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Hidden Verse' })).toBeInTheDocument();
    expect(asked).not.toHaveBeenCalled();
  });

  it('do not link an entry of the pack to itself', async () => {
    await setUp(
      <CharacterLinkIndex systemId="x" campaignId={null} pack={pack}>
        <LinkScope scope={LinkScopeKind.Compendium}>{details('x:spell:echo')}</LinkScope>
      </CharacterLinkIndex>,
    );

    expect(await screen.findByRole('button', { name: 'Reed Song' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Echo Song' })).not.toBeInTheDocument();
  });
});

describe('an entry without a text that is opened by a former id', () => {
  const former = 'x:spell:old-plain';
  const describeOptions: PluginHost['describeOptions'] = async (_, { entries }) =>
    Object.fromEntries(
      entries.filter((id) => id === 'x:spell:plain').map((id) => [id, { subtitle: 'Says the current rune' }]),
    );

  const sources: [string, EntryFixture][] = [
    ['the pack', emberDart],
    ['the compendium', { ...emberDart, id: 'x:spell:plain', replacedIds: [former], description: null, facets: [] }],
  ];

  it.each(sources)('shows in the card what the plugin says about the current one of %s', async (_, entry) => {
    const { user } = await setUp(<EntryName entryId={former}>Plain Rune</EntryName>, { entry, describeOptions });

    await user.hover(screen.getByRole('button', { name: 'Plain Rune' }));

    expect(await screen.findByText('Says the current rune')).toBeInTheDocument();
  });

  it.each(sources)('shows in the details what the plugin says about the current one of %s', async (_, entry) => {
    await setUp(
      <SideToolsProvider tools={[]}>
        <CompendiumPeek id={former} campaignId={null} />
      </SideToolsProvider>,
      { entry, describeOptions },
    );

    expect(await screen.findByText('Says the current rune')).toBeInTheDocument();
  });
});

describe('a short term that only counts in a list', () => {
  const text = '**Traits:** Glow, old\n\n**Look:** Glow\n\nIts Glow is warm.';
  const spell = { ...emberDart, view: JSON.stringify(pack.entryViews!.spell), data: '{"traits":"Glow"}', facets: [] };
  const inIndex = (content: ReactNode) => (
    <CharacterLinkIndex systemId="x" campaignId={null} pack={pack}>
      {content}
    </CharacterLinkIndex>
  );
  const details = (id: string) =>
    inIndex(
      <SideToolsProvider tools={[]}>
        <CompendiumPeek id={id} campaignId={null} />
      </SideToolsProvider>,
    );
  const onlyLinkIn = async (value: string) => {
    const link = await screen.findByRole('button', { name: 'Glow' });
    expect(link.closest('dd')).toHaveTextContent(value);
    return link;
  };

  it.each([
    ['the compendium', { ...spell, description: text }, name, 'Ember Dart'],
    ['the compendium, by its facet', { ...spell, facets: [facet('Traits', 'Glow', 'old')] }, name, 'Ember Dart'],
    ['the pack', emberDart, <EntryName entryId="x:spell:lit">Lit Song</EntryName>, 'Lit Song'],
  ])('links on the card of an entry of %s', async (_, entry, content, label) => {
    const { user, open } = await setUp(inIndex(content), { entry });

    await user.hover(screen.getByRole('button', { name: label }));
    await user.click(await onlyLinkIn('Glow, old'));

    expect(open).toHaveBeenCalledWith('x:rule:gleam');
  });

  it('links in what the plugin says about an entry without a text', async () => {
    const describeOptions: PluginHost['describeOptions'] = async () => ({
      'x:spell:bare': {
        subtitle: '1d6 · Glow',
        facts: [
          { label: 'Traits', text: 'old, Glow' },
          { label: 'Look', text: 'Glow' },
        ],
      },
    });
    const { user } = await setUp(inIndex(<EntryName entryId="x:spell:bare">Bare Rune</EntryName>), { describeOptions });

    await user.hover(screen.getByRole('button', { name: 'Bare Rune' }));

    const links = await screen.findAllByRole('button', { name: 'Glow' });
    expect(links.map((link) => link.closest('dd, p')!.textContent)).toEqual(['1d6 · Glow', 'old, Glow']);
  });

  it.each([
    ['the compendium', { ...spell, description: text }, emberDart.id],
    ['the pack', emberDart, 'x:spell:lit'],
  ])('links in the details of an entry of %s and not in its text', async (_, entry, id) => {
    await setUp(details(id), { entry });

    await onlyLinkIn('Glow, old');
    expect(screen.getByText('Its Glow is warm.')).toBeInTheDocument();
    await expectNoAxeViolations(document.body);
  });

  it('links in the notes of a table of items, only the value and never the item itself', async () => {
    const hints = [
      { id: 'glow', label: 'Gleaming', value: 'old, Glow', isTermList: true },
      { id: 'look', label: 'Look', value: 'Glow' },
      { id: 'mark', label: null, value: 'Glow' },
    ];
    const row = { details: { kind: null, weight: null, price: null, hints }, count: 1, quantity: '1', title: 'Lamp' };
    await setUp(
      inIndex(
        <EntryDetailsTable
          label="Items"
          beforeTitle="Active"
          columns={{ before: false, weight: false, price: false, hints: true, actions: false }}
          rows={[
            { ...row, key: 'lamp', entryId: 'x:item:lamp', name: 'Lamp' },
            { ...row, key: 'gleam', entryId: 'x:rule:gleam', name: 'Gleam' },
          ]}
        />,
      ),
    );

    const link = await screen.findByRole('button', { name: 'Glow' });

    expect(link.closest('tr')).toHaveTextContent(/Gleaming: old, GlowLook: GlowGlow$/);
    expect(screen.queryByRole('button', { name: 'Gleaming' })).not.toBeInTheDocument();
    await expectNoAxeViolations(document.body);
  });
});

describe('a text of several lines on the sheet', () => {
  const textWidget = (bind: string) => (
    <CharacterLinkIndex systemId="x" campaignId={null} pack={pack}>
      <TextWidget
        field={{ id: 'story', widget: 'text', bind }}
        label="Story"
        pack={pack}
        pluginId="x@1.0.0"
        source={{ character, stats: { values: {}, texts: { story: { en: lines } } } }}
        character={character}
        data={{ stats: { values: {} } } as unknown as WidgetProps['data']}
        find={packFind(() => null, {})}
        localize={(text) => text.en}
      />
    </CharacterLinkIndex>
  );
  const lines = 'Ember Dart first.\n\nEmber Dart, then Reed Song.';
  const character = { systemId: 'x', values: {}, choices: {}, entries: [], data: { details: { story: lines } } };

  it('links the first mention only and keeps its lines', async () => {
    await setUp(textWidget('texts.story'));

    expect(await screen.findByRole('button', { name: 'Reed Song' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Ember Dart' })).toHaveLength(1);
    const shown = [...screen.getByRole('main').querySelectorAll('p')].map(({ textContent }) => textContent);
    expect(shown).toEqual(['ready', 'Story', 'Ember Dart first.', 'Ember Dart, then Reed Song.']);
  });

  it('stays plain when the player wrote it', async () => {
    const { queries } = await setUp(textWidget('data.details.story'));

    await waitFor(() => expect(queries()).toContain('characterLinkIndexQuery'));
    expect(screen.getByText('Ember Dart, then Reed Song.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('PluginText', () => {
  it('links the first mention of a name and keeps Markdown characters', async () => {
    const { user, open } = await setUp(linked('*Ember Dart* _and_ Ember Dart.'));

    const link = await screen.findByRole('button', { name: 'Ember Dart' });

    expect(link.closest('main')).toHaveTextContent('*Ember Dart* _and_ Ember Dart.');
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await user.click(link);
    expect(open).toHaveBeenCalledWith(emberDart.id);
  });

  it('does not link an entry to itself', async () => {
    await setUp(linked('Ember Dart beats Reed Song.', emberDart.id));

    const main = within(screen.getByRole('main'));
    expect(await main.findByRole('button', { name: 'Reed Song' })).toBeInTheDocument();
    expect(main.queryByRole('button', { name: 'Ember Dart' })).not.toBeInTheDocument();
  });

  it('links an entry that only the pack knows, but no closed one', async () => {
    const { user, open } = await setUp(linked('Reed Song, Hidden Verse and Tide Call.'));

    await user.click(await screen.findByRole('button', { name: 'Reed Song' }));

    expect(open).toHaveBeenCalledWith('x:spell:reed');
    expect(screen.queryByRole('button', { name: 'Hidden Verse' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tide Call' }));
    expect(open).toHaveBeenLastCalledWith('x:spell:former');
  });

  it('stays plain text on a server that does not know the names', async () => {
    const { queries } = await setUp(linked('Casts Ember Dart and Reed Song.'), { isOldServer: true });

    await waitFor(() => expect(queries()).toContain('characterLinkIndexQuery'));

    expect(screen.getByText('Casts Ember Dart and Reed Song.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('links word forms everywhere and list forms only in a list of terms', async () => {
    await setUp(
      <CharacterLinkIndex systemId="x" campaignId={null} pack={pack}>
        <p>
          <PluginText>A Gleaming Edge gives a Glow.</PluginText>
        </p>
        <p>
          <PluginText isTermList>Glow (9 m), heavy</PluginText>
        </p>
      </CharacterLinkIndex>,
    );

    expect(await screen.findByRole('button', { name: 'Gleaming Edge' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Glow/ })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Glow' }).closest('p')).toHaveTextContent('Glow (9 m), heavy');
  });

  it('links list forms in the facts of an entry that are flags and in the subtitle of an option', async () => {
    await setUp(
      <CharacterLinkIndex systemId="x" campaignId={null} pack={pack}>
        <EntryFacts
          facts={[
            { label: 'Properties', value: 'heavy, Glow', isTermList: true },
            { label: 'Look', value: 'Glow' },
          ]}
        />
        <OptionPicker
          label="Weapon"
          options={[{ id: 'bow', label: 'Bow', facts: '1d6 · Glow', status: { kind: 'open' } }]}
          picked={[]}
          count={{ min: 1, max: 1 }}
          pack={pack}
          onChange={vi.fn()}
        />
      </CharacterLinkIndex>,
    );

    const links = await screen.findAllByRole('button', { name: 'Glow' });

    expect(links.map((link) => link.closest('dd, label span[id]')!.textContent)).toEqual(['heavy, Glow', '1d6 · Glow']);
  });

  it('links the subtitle and every fact of a stat block', async () => {
    await setUp(
      <CharacterLinkIndex systemId="x" campaignId={null} pack={pack}>
        <MonsterStatblock
          subtitle="Small spirit, Gleaming"
          facts={[{ label: 'Senses', value: 'Tide Call, dark sight' }]}
          abilities={[]}
        />
      </CharacterLinkIndex>,
    );

    const subtitle = await screen.findByRole('button', { name: 'Gleaming' });
    expect(subtitle.closest('p')).toHaveTextContent('Small spirit, Gleaming');
    expect(screen.getByRole('button', { name: 'Tide Call' }).closest('dd')).toHaveTextContent('Tide Call, dark sight');
  });
});
