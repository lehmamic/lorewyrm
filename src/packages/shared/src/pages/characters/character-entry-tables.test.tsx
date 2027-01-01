import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type {
  CharacterDraft,
  CharacterPlay,
  Entry,
  LocalizedText,
  PluginBundle,
  SheetSection,
} from '@lorewyrm/plugin-api';
import { repositoryRoot } from '@lorewyrm/plugin-api/testing/repository';

import { Locale } from '../../i18n/locale';
import { campaignFixture, type CharacterFixture, characterFixture, createFixtureApi } from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { type EntryFixture, entryFixture } from '../../test/compendium-fixtures';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../../test/test-plugin-host';

const path = '/campaigns/campaign-1/characters/character-1';
const choir = testBundleWithPackEntries('ember-choir');

function released(name: 'first-verses' | 'second-verse-spent'): CharacterDraft {
  const file = `src/packages/plugin-api/fixtures/plugins/ember-choir/migrations/fixtures/0.1.0/${name}.json`;
  return JSON.parse(readFileSync(join(repositoryRoot, file), 'utf8')) as CharacterDraft;
}

const secondVerse = released('second-verse-spent');
const withoutVerses: CharacterDraft = { ...released('first-verses'), entries: [], choices: {}, play: {} };

const withPack = (change: Partial<PluginBundle['pack']>): PluginBundle => ({
  ...choir,
  pack: { ...choir.pack, ...change },
});

const withoutTable = withPack({
  sheet: {
    ...choir.pack.sheet!,
    sections: choir.pack.sheet!.sections.map((section) => ({
      ...section,
      fields: section.fields.map((field) => ({ ...field, table: undefined, roleLabels: undefined })),
    })),
  },
});

const withEntryData = (slug: string, data: Record<string, unknown>): PluginBundle =>
  withPack({
    entries: choir.pack.entries.map((entry: Entry) =>
      entry.id === `ember-choir:verse:${slug}`
        ? { ...entry, data: { ...(entry.data as Record<string, unknown>), ...data } }
        : entry,
    ),
  });

type SetUp = {
  state?: CharacterDraft;
  play?: CharacterPlay;
  search?: string;
  locale?: Locale;
  bundle?: PluginBundle;
  compendium?: EntryFixture[];
  character?: Partial<CharacterFixture>;
  note?: LocalizedText;
};

function setUp({
  state = secondVerse,
  play,
  search = '?tab=verses',
  locale,
  bundle = choir,
  compendium,
  character,
  note,
}: SetUp = {}) {
  const rulePlugin = rulePluginFixture(bundle);
  const ruleSystem = { __typename: 'RuleSystem' as const, id: 'ember-choir', name: 'Ember Choir' };
  const { play: released = {}, ...draft } = state;
  const characters = [
    characterFixture({
      name: 'Aria',
      status: 'ACTIVE',
      state: JSON.stringify(draft),
      draft: null,
      play: JSON.stringify(play ?? released),
      ruleSystem,
      rulePlugin,
      ...character,
    }),
  ];
  const { onMutation } = createCharacterMutations(characters, draft, rulePlugin);
  const plugins = createTestPluginHost([bundle]);
  const withNotes: typeof plugins = {
    ...plugins,
    deriveStats: async (...args) => {
      const stats = await plugins.deriveStats(...args);
      return { ...stats, entries: stats.entries?.map((entry) => ({ ...entry, note })) };
    },
  };
  const onSent = vi.fn(onMutation);
  const app = renderApp({
    path: `${path}${search}`,
    locale,
    createPluginHost: () => (note ? withNotes : plugins),
    fetchGraphQL: createFixtureApi({
      campaigns: [campaignFixture({ ruleSystem, rulePlugin, characters })],
      compendium,
      onMutation: onSent,
    }),
  });
  const stored = () => JSON.parse(characters[0]!.play!) as CharacterPlay;
  return { ...app, user: userEvent.setup(), stored, onSent };
}

function rollEvery(die: number) {
  vi.spyOn(crypto, 'getRandomValues').mockImplementation((buffer) => {
    (buffer as Uint32Array)[0] = die - 1;
    return buffer;
  });
}

const table = (name: string) => screen.findByRole('table', { name });
const region = (name: string) => screen.getByRole('region', { name });
const row = (name: string | RegExp) => screen.getByRole('rowheader', { name }).closest('tbody')!;
const headings = () => screen.queryAllByRole('heading', { level: 3 }).map(({ textContent }) => textContent);
const columns = (of: HTMLElement) =>
  within(of)
    .getAllByRole('columnheader')
    .map(({ textContent }) => textContent);
const cell = (name: string | RegExp, column: string) =>
  row(name).querySelector<HTMLElement>(`[data-column="${column}"]`)!;
const filter = () => screen.getByRole('radiogroup', { name: 'Filter Verses' });
const chips = () =>
  within(filter())
    .getAllByRole('radio')
    .map(({ textContent }) => textContent);
const uses = (of: string, name: RegExp) => within(region(of)).getByRole('group', { name });

const pencils = () =>
  screen.queryAllByRole('button', { name: /^Change (Verses|Token|Hum)$/ }).map((one) => one.getAttribute('aria-label'));
const openTab = (user: ReturnType<typeof userEvent.setup>, name: string) =>
  user.click(screen.getByRole('tab', { name }));
const dialog = async (name: string) => within(await screen.findByRole('dialog', { name: `Change ${name}` }));

describe('a table of entries on the character sheet', () => {
  afterEach(() => vi.restoreAllMocks());

  it('keeps the values above the tables, to roll and to change by hand', async () => {
    rollEvery(11);
    const { user } = setUp();
    await table('1st verse');

    const singing = region('Singing');
    expect(singing).toHaveTextContent('+3 (VOX)');
    expect(singing).toHaveTextContent('Changed by hand');
    expect(within(singing).getByRole('button', { name: 'Change Verse attack' })).toBeInTheDocument();
    expect(within(singing).getByRole('button', { name: 'Change Verse difficulty' })).toBeInTheDocument();
    await user.click(within(singing).getByRole('button', { name: /^Roll Verse attack/ }));
    expect(screen.getByRole('region', { name: /Notifications/ })).toHaveTextContent('Verse attack 1d20+7: 18');
  });

  it('shows one table per group with the columns that have content on the field', async () => {
    setUp();
    const hums = await table('Hums');

    expect(headings()).toEqual(['Hums', '1st verse', '2nd verse', '3rd verse']);
    const all = ['Name', 'Time', 'Range', 'Hit or DC', 'Effect', 'Notes'];
    expect(columns(hums)).toEqual(all);
    expect(columns(await table('2nd verse'))).toEqual(all);
    expect(cell(/Low hum/, 'time')).toHaveTextContent('Bonus action');
    expect(cell(/Low hum/, 'range')).toHaveTextContent('Self');
    expect(cell(/Low hum/, 'damage')).toHaveTextContent('—');
    expect(cell(/Low hum/, 'properties')).toHaveTextContent('1 minute');
    expect(cell(/Low hum/, 'properties')).toHaveTextContent('Round');
  });

  it('rolls hit and effect, shows a difficulty as text and joins several damage rolls', async () => {
    rollEvery(3);
    const { user } = setUp({ state: released('first-verses'), bundle: choir });
    await table('1st verse');
    const toasts = () => screen.getByRole('region', { name: /Notifications/ });

    const call = row(/Kindling call/);
    await user.click(within(call).getByRole('button', { name: /^Roll Kindling call, Attack:/ }));
    expect(toasts()).toHaveTextContent('Kindling call, Attack 1d20+5: 8');
    expect(call).toHaveTextContent('DC 13 Grit');
    expect(within(call).queryByRole('button', { name: /DC 13/ })).not.toBeInTheDocument();
    expect(within(call).getAllByRole('button', { name: /2d6|1d6/ })).toHaveLength(2);
    await user.click(within(call).getByRole('button', { name: /2d6/ }));
    expect(toasts()).toHaveTextContent('2d6: 6');
    await user.click(within(row(/Mending refrain/)).getByRole('button', { name: /Effect.*2d4/ }));
    expect(toasts()).toHaveTextContent('2d4: 6');
  });

  it('shows five damage rolls side by side', async () => {
    setUp();
    await table('2nd verse');

    const bells = cell(/Five bells/, 'damage');
    expect(within(bells).getAllByRole('button')).toHaveLength(5);
    expect(bells.textContent).toMatch(/1d4.*\+.*1d4.*\+.*1d4.*or.*1d6.*\+.*1d4/);
  });

  it('opens the entry from its name and explains the marks in the notes, without a star', async () => {
    const { user } = setUp();
    await table('2nd verse');

    const bells = () => row(/Five bells/);
    expect(within(bells()).queryByRole('button', { name: /^Mark of/ })).not.toBeInTheDocument();
    const note = within(cell(/Five bells/, 'properties')).getByRole('button', { name: 'Held' });
    await user.click(note);
    expect(await screen.findByRole('dialog')).toHaveTextContent('Ends when you stop singing it');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(note).toHaveFocus());

    await user.hover(within(cell(/Five bells/, 'properties')).getByRole('button', { name: 'Carrying' }));
    expect(await screen.findByText(/The verse is heard through walls/)).toBeInTheDocument();

    await user.click(within(bells()).getByRole('button', { name: 'Five bells over the drowned harbour' }));
    const details = await screen.findByRole('complementary', { name: 'Tool: Details' });
    expect(await within(details).findByText(/Five voices ring at once/)).toBeInTheDocument();
  });

  it('says below the name where the entry comes from and which role it has', async () => {
    setUp();
    await table('1st verse');

    expect(cell(/Quiet watch/, 'name')).toHaveTextContent('Cantor · Level 1');
    expect(cell(/Five bells/, 'name')).toHaveTextContent('Cantor · Level 2');
    expect(cell(/Hearth song/, 'name')).toHaveTextContent('Cantor · Level 1 · always ready');
    expect(cell(/Candle song/, 'name')).toHaveTextContent('Hearth gift');
  });

  it('names the origin whose role the table shows', async () => {
    const song = 'ember-choir:verse:hearth-song';
    const heard = JSON.parse(
      JSON.stringify(choir.pack).replace(`"entry":"${song}","as":"always"`, `"entry":"${song}","as":"heard"`),
    ) as PluginBundle['pack'];
    const pack = {
      ...heard,
      entries: heard.entries.map((entry) =>
        entry.id === 'ember-choir:feature:hearth-gift'
          ? { ...entry, grants: [...(entry.grants ?? []), { type: 'entry' as const, entry: song, as: 'always' }] }
          : entry,
      ),
      sheet: {
        ...heard.sheet!,
        sections: heard.sheet!.sections.map((section) => ({
          ...section,
          fields: section.fields.map((field) => (field.table ? { ...field, exceptRoles: ['heard'] } : field)),
        })) as SheetSection[],
      },
    };
    setUp({ bundle: withPack(pack) });
    await table('1st verse');

    expect(cell(/Hearth song/, 'name')).toHaveTextContent('Hearth gift');
    expect(cell(/Hearth song/, 'name')).not.toHaveTextContent('Cantor');
  });

  it('keeps the uses of a group at its heading: spent before, stored, and given back by a rest', async () => {
    const first = setUp();
    await table('1st verse');

    expect(uses('1st verse', /^Breaths/)).toHaveAccessibleName(/2 of 3 left.*Night's rest/);
    expect(uses('1st verse', /^Hummed breath/)).toHaveAccessibleName(/0 of 1 left.*Breather/);
    expect(uses('2nd verse', /^Deep breaths/)).toHaveAccessibleName(/0 of 2 left/);
    expect(first.onSent).not.toHaveBeenCalled();

    await first.user.click(within(uses('1st verse', /^Breaths/)).getAllByRole('checkbox')[1]!);
    await waitFor(() => expect(first.stored().used!['breaths.first']).toBe(2));
    first.unmount();

    const second = setUp({ play: first.stored() });
    await table('1st verse');
    expect(uses('1st verse', /^Breaths/)).toHaveAccessibleName(/1 of 3 left/);
    await second.user.click(screen.getByRole('button', { name: 'Breather' }));
    await waitFor(() => expect(uses('1st verse', /^Hummed breath/)).toHaveAccessibleName(/1 of 1 left/));
    expect(uses('1st verse', /^Breaths/)).toHaveAccessibleName(/1 of 3 left/);
  });

  it('shows the uses of one entry at its row', async () => {
    setUp();
    await table('2nd verse');

    expect(within(row(/Candle song/)).getByRole('group', { name: /^Candle song.*0 of 1 left/ })).toBeInTheDocument();
  });

  it('shows a use only once: what stands at a group is in no list of resources', async () => {
    setUp();
    await table('1st verse');

    const stores = region('Stores');
    expect(within(stores).getByRole('group', { name: /^Honey lozenges/ })).toBeInTheDocument();
    expect(within(stores).getByRole('group', { name: /^Candle song/ })).toBeInTheDocument();
    expect(within(stores).queryByRole('group', { name: /^(Breaths|Hummed|Deep|Last)/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Breaths' })).not.toBeInTheDocument();
  });

  it('shows every group with uses when the character has no such entry, with a hint', async () => {
    setUp({ state: withoutVerses });
    await screen.findByRole('region', { name: '1st verse' });

    expect(headings()).toEqual(['1st verse', '2nd verse', '3rd verse']);
    expect(region('1st verse')).toHaveTextContent('Nothing here yet');
    expect(uses('1st verse', /^Breaths/)).toHaveAccessibleName(/2 of 2 left/);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(chips()).toEqual(['All', '1st verse', '2nd verse', '3rd verse']);
  });

  it('filters by group and by mark, and keeps the choice in the address', async () => {
    const { user, router } = setUp();
    await table('Hums');

    expect(chips()).toEqual(['All', 'Hums', '1st verse', '2nd verse', '3rd verse', 'Held', 'Carrying']);
    await user.click(within(filter()).getByRole('radio', { name: 'Held' }));
    expect(router.state.location.search).toContain('entries=_mark-held');
    expect(headings()).toEqual(['Hums', '1st verse', '2nd verse']);
    expect(screen.queryByRole('rowheader', { name: /Hearth song/ })).not.toBeInTheDocument();
    expect(uses('1st verse', /^Breaths/)).toBeInTheDocument();
    expect(columns(await table('2nd verse'))).toContain('Effect');

    await user.click(within(filter()).getByRole('radio', { name: '3rd verse' }));
    expect(headings()).toEqual(['3rd verse']);
    await user.click(within(filter()).getByRole('radio', { name: 'All' }));
    expect(router.state.location.search).not.toContain('entries=');
  });

  it.each([
    { search: '?tab=verses&entries=verse-2', shown: ['2nd verse'] },
    { search: '?tab=verses&entries=nothing', shown: ['Hums', '1st verse', '2nd verse', '3rd verse'] },
  ])('takes the filter of the address: $search', async ({ search, shown }) => {
    setUp({ search });
    await screen.findByRole('region', { name: '2nd verse' });

    expect(headings()).toEqual(shown);
  });

  it('names what the character chose below an entry, but not for a closed book', async () => {
    const bells = entryFixture({
      id: 'ember-choir:verse:five-bells',
      systemId: 'ember-choir',
      type: 'verse',
      name: 'Five bells over the drowned harbour',
      description: null,
      restricted: true,
      data: null,
    });
    setUp({ compendium: [bells], note: { en: 'Chosen: [Ember spark](entry:ember-choir:verse:ember-spark).' } });
    await table('2nd verse');

    await waitFor(() => expect(row(/Five bells/)).toHaveTextContent('Book not available'));
    expect(row(/Five bells/)).not.toHaveTextContent('Chosen');
    expect(row(/Mending refrain/)).toHaveTextContent('Chosen: Ember spark.');
  });

  it('shows only the name of an entry of a book that is not open', async () => {
    const bells = entryFixture({
      id: 'ember-choir:verse:five-bells',
      systemId: 'ember-choir',
      type: 'verse',
      name: 'Five bells over the drowned harbour',
      description: null,
      restricted: true,
      data: null,
    });
    setUp({ compendium: [bells] });
    await table('2nd verse');

    await waitFor(() => expect(row(/Five bells/)).toHaveTextContent('Book not available'));
    expect(cell(/Five bells/, 'time')).toBeEmptyDOMElement();
    expect(cell(/Five bells/, 'range')).toBeEmptyDOMElement();
    expect(cell(/Five bells/, 'properties')).toBeEmptyDOMElement();
    expect(within(row(/Five bells/)).queryByRole('button', { name: 'Held' })).not.toBeInTheDocument();
  });

  it('shows the range in the measurement system of the reader', async () => {
    window.localStorage.setItem('dm-tool-measurement-system', 'metric');
    setUp({ bundle: withEntryData('ember-spark', { range: '60 feet' }), state: released('first-verses') });
    await table('Hums');

    expect(cell(/Ember spark/, 'range')).toHaveTextContent('18 m');
    window.localStorage.removeItem('dm-tool-measurement-system');
  });

  it('never converts a price in the notes, whatever the plugin names its currency', async () => {
    window.localStorage.setItem('dm-tool-measurement-system', 'metric');
    const priced = withEntryData('ember-spark', { fee: { amount: 5, currency: 'pound' } });
    const verses = priced.pack.entryViews!.verse!;
    const currencies: [{ key: string; label: { en: string } }] = [{ key: 'pound', label: { en: 'pounds' } }];
    const fee = { id: 'fee', label: { en: 'Fee' }, path: 'fee', format: 'price' as const, currencies };
    const entryViews = { ...priced.pack.entryViews, verse: { ...verses, facts: [...(verses.facts ?? []), fee] } };
    setUp({ bundle: { ...priced, pack: { ...priced.pack, entryViews } }, state: released('first-verses') });
    await table('Hums');

    expect(cell(/Ember spark/, 'properties')).toHaveTextContent('5 pounds');
    window.localStorage.removeItem('dm-tool-measurement-system');
  });

  it('speaks German, with the facts of the description', async () => {
    setUp({ locale: Locale.German });
    const first = await screen.findByRole('table', { name: '1. Strophe' });

    expect(columns(first)).toEqual(['Name', 'Zeit', 'Reichweite', 'Treffer oder SG', 'Wirkung', 'Notizen']);
    expect(cell(/Herdlied/, 'name')).toHaveTextContent('Vorsänger · Stufe 1 · immer bereit');
    expect(cell(/Herdlied/, 'time')).toHaveTextContent('Aktion');
    expect(cell(/Herdlied/, 'range')).toHaveTextContent('Berührung');
    expect(cell(/Herdlied/, 'properties')).toHaveTextContent('1 Stunde');
    expect(screen.getByRole('radiogroup', { name: 'Strophen filtern' })).toBeInTheDocument();
  });

  it('prints the tables with their uses and without chips', async () => {
    setUp();
    await table('1st verse');

    act(() => void window.dispatchEvent(new Event('beforeprint')));

    expect(screen.queryByRole('radiogroup', { name: 'Filter Verses' })).not.toBeInTheDocument();
    expect(screen.getByRole('table', { name: '1st verse' })).toBeInTheDocument();
    expect(uses('1st verse', /^Breaths/)).toBeInTheDocument();
    act(() => void window.dispatchEvent(new Event('afterprint')));
  });

  it('looks as before for a plugin without a table', async () => {
    setUp({ bundle: withoutTable });
    const verses = await screen.findByRole('region', { name: 'Verses' });

    expect(within(verses).queryByRole('table')).not.toBeInTheDocument();
    expect(within(region('Breaths')).getByRole('group', { name: /^Deep breaths/ })).toBeInTheDocument();
    expect(within(region('Stores')).getByRole('group', { name: /^Deep breaths/ })).toBeInTheDocument();
  });

  it('has the pencil of a choice of its type above the groups, and only there', async () => {
    const { user } = setUp();
    await table('1st verse');

    await waitFor(() => expect(pencils()).toEqual(['Change Verses']));
    await openTab(user, 'Features');
    const features = screen.getByRole('tabpanel', { name: 'Features' });
    expect(pencils()).toEqual(['Change Token']);
    expect(features).toHaveTextContent('Brass tuning fork');
    expect(features).not.toHaveTextContent(/Verses|Quiet watch|Mending refrain|Five bells/);
    await user.click(within(features).getByRole('button', { name: 'Change Token' }));
    expect((await dialog('Token')).queryByRole('checkbox', { name: /refrain/i })).not.toBeInTheDocument();
  });

  it('opens the dialog with the choice of the table alone and saves it', async () => {
    const { user, onSent } = setUp();
    await table('1st verse');

    await user.click(await screen.findByRole('button', { name: 'Change Verses' }));
    const shown = await dialog('Verses');
    expect(shown.queryByRole('radio', { name: /tuning fork/ })).not.toBeInTheDocument();
    await user.click(await shown.findByRole('checkbox', { name: /Mending refrain/ }));
    await user.click(shown.getByRole('checkbox', { name: /Kindling call/ }));
    await user.click(shown.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(JSON.stringify(onSent.mock.calls)).toContain('ember-choir:verse:kindling-call');
    expect(await screen.findByRole('rowheader', { name: /Kindling call/ })).toBeInTheDocument();
  });

  it('shows no pencil to a reader, and the choice still not among the features', async () => {
    const { user } = setUp({ character: { viewerCanEdit: false } });
    await table('1st verse');

    expect(screen.queryByRole('button', { name: /^Change (Verses|Token)/ })).not.toBeInTheDocument();
    await openTab(user, 'Features');
    const features = screen.getByRole('tabpanel', { name: 'Features' });
    await waitFor(() => expect(features).toHaveTextContent('Brass tuning fork'));
    expect(features).not.toHaveTextContent(/Verses|Quiet watch/);
    expect(screen.queryByRole('button', { name: /^Change (Verses|Token)/ })).not.toBeInTheDocument();
  });

  it('keeps the pencil with the features when the plugin has no table', async () => {
    const { user } = setUp({ bundle: withoutTable, search: '?tab=gifts' });

    await waitFor(() => expect(pencils()).toEqual(['Change Token', 'Change Verses']));
    await user.click(screen.getByRole('button', { name: 'Change Token' }));
    const shown = await dialog('Songbook');
    expect(await shown.findByRole('checkbox', { name: /Mending refrain/ })).toBeInTheDocument();
  });

  it('offers both choices of a rest', async () => {
    const { user } = setUp();
    await table('1st verse');

    await user.click(screen.getByRole('button', { name: "Night's rest" }));

    expect(await screen.findByRole('button', { name: 'Change Songbook' })).toBeInTheDocument();
  });

  it('has no accessibility violations', async () => {
    const { container } = setUp();
    await table('1st verse');

    await expectNoAxeViolations(container);
  });
});
