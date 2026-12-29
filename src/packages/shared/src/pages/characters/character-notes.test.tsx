import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations, replaceMarkdownEditorText } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, CharacterPlay, PluginBundle, PluginPack } from '@lorewyrm/plugin-api';

import type { PlayPatch } from '../../character-sheet/merge-patch';
import { campaignFixture, type CharacterFixture, characterFixture, createFixtureApi } from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { deferred } from '../../test/deferred';
import { findUndoButton } from '../../test/find-undo-button';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';
import { createUnsavedInputProbe } from '../../test/unsaved-input-probe';

const path = '/campaigns/campaign-1/characters/character-1';
const ledger = testBundle('salt-ledger');

type Sections = NonNullable<PluginPack['sheet']>['sections'];

function withSections(change: (sections: Sections) => Sections): PluginBundle {
  const sheet = ledger.pack.sheet!;
  return { ...ledger, pack: { ...ledger.pack, sheet: { ...sheet, sections: change(sheet.sections) } } };
}

const scribblings = ledger.pack.sheet!.sections.find(({ id }) => id === 'scribblings')!;
const withoutNotes = withSections((sections) => sections.filter(({ id }) => id !== 'scribblings'));

type Options = {
  play?: CharacterPlay;
  character?: Partial<CharacterFixture>;
  search?: string;
  bundle?: PluginBundle;
  reply?: Promise<void>;
};

function setUp({ play = {}, character = {}, search = '?tab=jottings', bundle = ledger, reply }: Options = {}) {
  const { id: systemId } = bundle.manifest;
  const hero: CharacterDraft = { systemId, level: 1, values: {}, choices: {}, entries: [] };
  const stats = { values: { grit: 2 } };
  const ruleSystem = { __typename: 'RuleSystem' as const, id: systemId, name: 'Rules' };
  const rulePlugin = rulePluginFixture(bundle);
  const characters = [
    characterFixture({
      name: 'Aria',
      status: 'ACTIVE',
      state: JSON.stringify(hero),
      draft: null,
      play: JSON.stringify(play),
      ruleSystem,
      rulePlugin,
      ...character,
    }),
  ];
  const { onMutation, calls, fail } = createCharacterMutations(characters, hero, rulePlugin);
  const { probe, hasUnsavedInput } = createUnsavedInputProbe();
  const app = renderApp({
    shellExtension: probe,
    path: `${path}${search}`,
    createPluginHost: () =>
      createTestPluginHost({
        deriveStats: () => Promise.resolve(stats),
        describeRolls: () => Promise.resolve([]),
      }),
    fetchGraphQL: createFixtureApi({
      campaigns: [campaignFixture({ ruleSystem, rulePlugin, characters })],
      onMutation: async (name, variables) => {
        await reply;
        return onMutation(name, variables);
      },
    }),
  });
  const patches = () =>
    calls
      .filter(({ name }) => name === 'changeCharacterPlay')
      .map(({ input }) => JSON.parse(input.patch!) as PlayPatch);
  return { ...app, user: userEvent.setup(), fail, patches, hasUnsavedInput };
}

const region = (name: string) => screen.findByRole('region', { name });
const button = (name: string) => screen.queryByRole('button', { name });
const findButton = (name: string) => screen.findByRole('button', { name });
const textbox = (name: string) => screen.findByRole('textbox', { name });
const write = async (name: string, text: string) => replaceMarkdownEditorText(await textbox(name), text);
const save = () => screen.getByRole('button', { name: 'Save' });
const noteButtons = () => screen.queryAllByRole('button', { name: /^(Change|Add) / });
const headings = () => screen.queryAllByRole('heading', { level: 2 }).map(({ textContent }) => textContent);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('The note groups of a character sheet', () => {
  it('shows each group of the tab with its heading, a pencil or a button to add, and a filter', async () => {
    const { user, router, container } = setUp({ play: { notes: 'Owes Vex', noteGroups: { omens: 'Red tide' } } });

    expect(within(await region('Loose leaves')).getByText('Owes Vex')).toBeInTheDocument();
    expect(headings()).toEqual(expect.arrayContaining(['Loose leaves', 'Debtors', 'Salt routes', 'Omens']));
    expect(within(await region('Omens')).getByRole('button', { name: 'Change Omens' })).toBeInTheDocument();
    expect(within(await region('Debtors')).getByRole('button', { name: 'Add Debtors' })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('radio', { name: 'Debtors' }));

    expect(router.state.location.search).toBe('?tab=jottings&section=scribblings.debtors');
    expect(screen.queryByRole('region', { name: 'Omens' })).not.toBeInTheDocument();
  });

  it('keeps the description of the section above its groups, whatever the filter shows', async () => {
    const description = 'Whatever the salt leaves behind.';
    const bundle = withSections((sections) =>
      sections.map((section) =>
        section.id === 'scribblings' ? { ...section, description: { en: description } } : section,
      ),
    );
    const { user } = setUp({ bundle });
    const isAboveTheFilter = () =>
      screen
        .getByText(description)
        .compareDocumentPosition(screen.getByRole('radiogroup', { name: 'Filter sections' }));

    await region('Debtors');
    expect(isAboveTheFilter()).toBe(Node.DOCUMENT_POSITION_FOLLOWING);

    await user.click(screen.getByRole('radio', { name: 'Omens' }));
    expect(isAboveTheFilter()).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('changes only the one group, returns the focus to its pencil and offers undo', async () => {
    const { user, patches } = setUp({ play: { notes: 'Owes Vex' } });

    await user.click(await findButton('Add Salt routes'));
    expect(await textbox('Salt routes')).toHaveFocus();
    await write('Salt routes', 'Past the **mill**');
    await user.click(save());

    const pencil = await findButton('Change Salt routes');
    await waitFor(() => expect(pencil).toHaveFocus());
    expect(screen.getByText('mill').tagName).toBe('STRONG');
    expect(patches()).toEqual([{ noteGroups: { 'salt-routes': 'Past the **mill**' } }]);

    const toast = (await screen.findByText('Salt routes changed')).closest('li')!;
    await user.click(await findUndoButton(toast));

    expect(await findButton('Add Salt routes')).toBeInTheDocument();
    expect(patches().at(-1)).toEqual({ noteGroups: { 'salt-routes': null } });
  });

  it('names the plain notes "Add notes" and sends them as notes, removed when emptied', async () => {
    const { user, patches } = setUp({ play: { noteGroups: { omens: 'Red tide' } } });

    await user.click(await findButton('Add notes'));
    await write('Loose leaves', 'Owes Vex');
    await user.click(save());
    await user.click(await findButton('Change Loose leaves'));
    await write('Loose leaves', '  ');
    await user.click(save());

    await waitFor(async () => expect(await findButton('Add notes')).toHaveFocus());
    expect(patches()).toEqual([{ notes: 'Owes Vex' }, { notes: null }]);
  });

  it('returns the focus after cancel, to the pencil or to the button to add', async () => {
    const { user, patches } = setUp({ play: { noteGroups: { omens: 'Red tide' } } });

    await user.click(await findButton('Change Omens'));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(async () => expect(await findButton('Change Omens')).toHaveFocus());

    await user.click(await findButton('Add Debtors'));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(async () => expect(await findButton('Add Debtors')).toHaveFocus());
    expect(patches()).toEqual([]);
  });

  it('keeps open texts across the tab and the filter, and announces them as unsaved', async () => {
    const { user, hasUnsavedInput } = setUp();

    await user.click(await findButton('Add Debtors'));
    expect(hasUnsavedInput()).toBe(false);
    await write('Debtors', 'Vex');
    await user.click(screen.getByRole('tab', { name: 'Accounts' }));
    expect(screen.queryByRole('textbox', { name: 'Debtors' })).not.toBeInTheDocument();
    expect(hasUnsavedInput()).toBe(true);
    await user.click(screen.getByRole('tab', { name: 'Jottings' }));
    await user.click(screen.getByRole('radio', { name: 'Omens' }));
    await user.click(screen.getByRole('radio', { name: 'All' }));

    expect(await textbox('Debtors')).toHaveTextContent('Vex');
    expect(hasUnsavedInput()).toBe(true);
  });

  it('keeps the text after a refused save', async () => {
    const { user, fail } = setUp();
    fail.set('changeCharacterPlay', 'This text could not be stored.');

    await user.click(await findButton('Add Debtors'));
    await write('Debtors', 'Vex');
    await user.click(save());

    expect(await screen.findByText('This text could not be stored.')).toBeInTheDocument();
    expect(await textbox('Debtors')).toHaveTextContent('Vex');
    await waitFor(() => expect(save()).toBeEnabled());
  });

  it('keeps what was typed while the text was saved', async () => {
    const reply = deferred<void>();
    const { user, patches } = setUp({ reply: reply.promise });

    await user.click(await findButton('Add Debtors'));
    await write('Debtors', 'Vex');
    await user.click(save());
    await write('Debtors', 'Vex and Mira');
    await act(async () => reply.resolve());

    await waitFor(() => expect(patches()).toHaveLength(1));
    await waitFor(() => expect(save()).toBeEnabled());
    expect(await textbox('Debtors')).toHaveTextContent('Vex and Mira');
  });

  it('keeps an open text of a character that gets retired, without saving it', async () => {
    const { user } = setUp();

    await user.click(await findButton('Add Debtors'));
    await write('Debtors', 'Vex');
    await user.click(screen.getByRole('button', { name: 'Actions for Aria' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Status' }));
    const retired = await screen.findByRole('menuitemradio', { name: 'Retired' });
    act(() => retired.focus());
    await user.keyboard('{Enter}');

    await waitFor(() => expect(save()).toBeDisabled());
    expect(await textbox('Debtors')).toHaveTextContent('Vex');
    expect(button('Add Omens')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('region', { name: 'Debtors' })).not.toBeInTheDocument();
  });

  it('runs the command of a group from another tab: opens its tab, clears the filter and focuses it', async () => {
    const { user, router } = setUp({ search: '?tab=accounts&section=scribblings.debtors' });

    await screen.findByRole('tab', { name: 'Jottings' });
    await user.keyboard('{Control>}{Shift>}P{/Shift}{/Control}');
    const bar = await screen.findByRole('dialog', { name: 'Command bar' });
    await user.keyboard('Change Omens');
    await user.click(await within(bar).findByRole('option', { name: /Change Omens/ }));

    await waitFor(async () => expect(await textbox('Omens')).toHaveFocus());
    expect(router.state.location.search).toBe('?tab=jottings');
  });

  it('shows a reader only the filled groups, without a way to change them', async () => {
    setUp({ play: { noteGroups: { omens: 'Red tide' } }, character: { viewerCanEdit: false } });

    expect(within(await region('Omens')).getByText('Red tide')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Debtors' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Loose leaves' })).not.toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: 'Filter sections' })).not.toBeInTheDocument();
    expect(noteButtons()).toEqual([]);
  });

  it('leaves the tab out for a reader when no group has a text', async () => {
    setUp({ character: { viewerCanEdit: false }, search: '' });

    expect(await screen.findByRole('tab', { name: 'Accounts' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Jottings' })).not.toBeInTheDocument();
  });

  it('keeps the text of a dropped group editable under its id until it is emptied', async () => {
    const { user, patches } = setUp({ play: { noteGroups: { 'old-allies': 'Mira' } } });

    const dropped = await region('Earlier group: old-allies');
    expect(headings().filter((name) => name!.startsWith('Earlier'))).toEqual(['Earlier group: old-allies']);
    await user.click(within(dropped).getByRole('button', { name: 'Change Earlier group: old-allies' }));
    await write('Earlier group: old-allies', '');
    await user.click(save());

    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Earlier group: old-allies' })).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole('radio', { name: 'Earlier group: old-allies' })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('radio', { name: 'All' })).toHaveFocus());
    expect(patches()).toEqual([{ noteGroups: { 'old-allies': null } }]);

    const toast = (await screen.findByText('Earlier group: old-allies changed')).closest('li')!;
    await user.click(await findUndoButton(toast));

    expect(within(await region('Earlier group: old-allies')).getByText('Mira')).toBeInTheDocument();
    expect(document.body).not.toHaveFocus();
  });

  it('keeps the focus on the panel when the filtered group disappears', async () => {
    const { user } = setUp({
      play: { noteGroups: { 'old-allies': 'Mira' } },
      search: '?tab=jottings&section=scribblings._earlier_old-allies',
    });

    await user.click(await findButton('Change Earlier group: old-allies'));
    await write('Earlier group: old-allies', '');
    await user.click(save());

    await waitFor(() => expect(screen.getByRole('radio', { name: 'All' })).toHaveFocus());
  });

  it('moves the focus to the tabs when the section of the last earlier text disappears', async () => {
    const { user } = setUp({ bundle: withoutNotes, play: { noteGroups: { debtors: 'Mira' } }, search: '' });

    await user.click(await findButton('Change Earlier group: debtors'));
    await write('Earlier group: debtors', '');
    await user.click(save());

    await waitFor(() => expect(screen.getByRole('tab', { selected: true })).toHaveFocus());
    expect(screen.queryByRole('region', { name: 'Earlier group: debtors' })).not.toBeInTheDocument();
  });

  it('moves the focus to the pencil that stays in a section of earlier texts', async () => {
    const play = { notes: 'Owes Vex', noteGroups: { debtors: 'Mira' } };
    const { user } = setUp({ bundle: withoutNotes, play, search: '' });

    await user.click(await findButton('Change Earlier group: debtors'));
    await write('Earlier group: debtors', '');
    await user.click(save());

    await waitFor(async () => expect(await findButton('Change Earlier notes')).toHaveFocus());
  });

  it('gives texts without any notes field a section of their own after the tabs', async () => {
    const play = { notes: 'Owes Vex', noteGroups: { debtors: 'Mira' } };
    setUp({ bundle: withoutNotes, play, search: '?tab=accounts' });

    const notes = await region('Notes');
    expect(within(notes).getByRole('button', { name: 'Change Earlier notes' })).toBeInTheDocument();
    expect(within(notes).getByRole('button', { name: 'Change Earlier group: debtors' })).toBeInTheDocument();
    expect(screen.getByRole('tabpanel').compareDocumentPosition(notes)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('names a single earlier text at the heading of that section', async () => {
    const { user } = setUp({ bundle: withoutNotes, play: { noteGroups: { debtors: 'Mira' } }, search: '' });

    const notes = await region('Earlier group: debtors');
    expect(within(notes).getAllByText('Earlier group: debtors')).toHaveLength(1);
    await user.click(within(notes).getByRole('button', { name: 'Change Earlier group: debtors' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() =>
      expect(within(notes).getByRole('button', { name: 'Change Earlier group: debtors' })).toHaveFocus(),
    );
  });

  it('names a note above its text in a section with other widgets', async () => {
    const [loose] = scribblings.fields;
    const bundle = withSections((sections) =>
      sections.map((section) =>
        section.id === 'standing' ? { ...section, fields: [...section.fields, loose] } : section,
      ),
    );
    // Without the secrets, which only the player gets as a group of their own
    setUp({ bundle, play: { notes: 'Owes Vex' }, character: { viewerIsOwner: false }, search: '?tab=accounts' });

    const standing = await region('Standing');
    expect(within(standing).getByText('Loose leaves')).toBeInTheDocument();
    expect(within(standing).getByRole('button', { name: 'Change Loose leaves' })).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: 'Filter sections' })).not.toBeInTheDocument();
  });

  it('filters notes and details of one tab together', async () => {
    const bundle = withSections((sections) =>
      sections.map((section) => (section.id === 'scribblings' ? { ...section, tab: 'background' } : section)),
    );
    setUp({ bundle, search: '?tab=background' });

    await region('Debtors');
    const chips = within(screen.getByRole('radiogroup', { name: 'Filter sections' })).getAllByRole('radio');
    expect(chips.map((chip) => chip.textContent)).toEqual(
      expect.arrayContaining(['All', 'Person', 'Tales', 'Loose leaves', 'Debtors', 'Salt routes', 'Omens']),
    );
  });

  it('lists every filled group without filter and controls while printing, then brings the text back', async () => {
    const { user } = setUp({
      play: { notes: 'Owes Vex', noteGroups: { omens: 'Red tide' } },
      search: '?tab=jottings&section=scribblings.omens',
    });
    await user.click(await findButton('Change Omens'));
    await write('Omens', 'Black tide');

    act(() => void window.dispatchEvent(new Event('beforeprint')));

    expect(screen.queryByRole('radiogroup', { name: 'Filter sections' })).not.toBeInTheDocument();
    expect(screen.getByText('Owes Vex')).toBeInTheDocument();
    expect(screen.getByText('Red tide')).toBeInTheDocument();
    expect(screen.queryByText('Debtors')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Omens' })).not.toBeInTheDocument();
    expect(noteButtons()).toEqual([]);

    act(() => void window.dispatchEvent(new Event('afterprint')));

    expect(await textbox('Omens')).toHaveTextContent('Black tide');
    expect(screen.getByRole('radio', { name: 'Omens' })).toBeChecked();
  });
});

describe('The length of the notes', () => {
  it('says by how much one group is too long', async () => {
    const { user } = setUp();

    await user.click(await findButton('Add Debtors'));
    await write('Debtors', 'x'.repeat(20_001));

    expect(await screen.findByText('1 character too long')).toBeInTheDocument();
    expect(save()).toBeDisabled();
  });

  // Stored as 6 characters each, so the other notes take 69 602 of the 70 000
  const full = 'é'.repeat(11_600);
  const together = 'All groups together are too long. Shorten this group or another one.';

  it('says that all groups together are too long, at the field, until they fit', async () => {
    const { user } = setUp({ play: { notes: full } });

    await user.click(await findButton('Add Debtors'));
    await write('Debtors', 'x'.repeat(400));

    expect(await screen.findByText(together)).toBeInTheDocument();
    expect(await textbox('Debtors')).toHaveAccessibleDescription(expect.stringContaining(together));
    expect(save()).toBeDisabled();

    await write('Debtors', 'x'.repeat(100));

    expect(screen.queryByText(together)).not.toBeInTheDocument();
    expect(save()).toBeEnabled();
  });

  it('lets an already too long character shorten its notes', async () => {
    const { user } = setUp({ play: { notes: 'é'.repeat(12_000) } });

    await user.click(await findButton('Change Loose leaves'));
    await write('Loose leaves', 'é'.repeat(11_900));

    expect(screen.queryByText(together)).not.toBeInTheDocument();
    expect(save()).toBeEnabled();
  });
});

describe('The notes of a plugin with one notes field', () => {
  const tidewardens = testBundle('tidewardens');

  it('has the pencil at the heading of the section, no filter and no second label', async () => {
    const { user, patches } = setUp({
      bundle: tidewardens,
      character: { viewerIsOwner: false },
      search: '?tab=journal',
    });

    const notes = await region('Logbook');
    expect(headings().filter((name) => name === 'Logbook')).toHaveLength(1);
    expect(within(notes).queryByText('Notes')).not.toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: 'Filter sections' })).not.toBeInTheDocument();
    await user.click(within(notes).getByRole('button', { name: 'Add notes' }));
    await write('Logbook', 'Owes Vex');
    await user.click(save());

    await waitFor(() => expect(within(notes).getByRole('button', { name: 'Change Logbook' })).toHaveFocus());
    expect(patches()).toEqual([{ notes: 'Owes Vex' }]);
  });
});
