import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, DerivedStats, PluginBundle } from '@lorewyrm/plugin-api';

import {
  campaignFixture,
  type CharacterFixture,
  characterFixture,
  createFixtureApi,
  workflowDraftFixture,
} from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { deferred } from '../../test/deferred';
import { detailsBundle, detailsPack } from '../../test/details-plugin';
import { findDetails } from '../../test/find-details';
import { findUndoButton } from '../../test/find-undo-button';
import { renderApp } from '../../test/render-app';
import { stubElementWidth } from '../../test/stub-element-width';
import { createTestPluginHost, rulePluginFixture } from '../../test/test-plugin-host';
import { createUnsavedInputProbe } from '../../test/unsaved-input-probe';

const path = '/campaigns/campaign-1/characters/character-1';
const stats: DerivedStats = { values: {}, texts: { size: { en: 'Small' } } };
const hero = (details: Record<string, string>): CharacterDraft => ({
  systemId: 'salt-road',
  level: 1,
  values: {},
  choices: {},
  entries: [],
  data: { details },
});

type Options = {
  details?: Record<string, string>;
  character?: Partial<CharacterFixture>;
  search?: string;
  bundle?: PluginBundle;
  derived?: DerivedStats;
  reply?: Promise<void>;
};

function setUp({
  details = {},
  character = {},
  search = '?tab=story',
  bundle = detailsBundle,
  derived = stats,
  reply,
}: Options = {}) {
  const rulePlugin = rulePluginFixture(bundle);
  const characters = [
    characterFixture({
      name: 'Aria',
      status: 'ACTIVE',
      state: JSON.stringify(hero(details)),
      draft: null,
      ruleSystem: { __typename: 'RuleSystem', id: 'salt-road', name: 'Salt Road' },
      rulePlugin,
      ...character,
    }),
  ];
  const { onMutation, calls, fail } = createCharacterMutations(characters, hero({}), rulePlugin);
  const { probe, hasUnsavedInput } = createUnsavedInputProbe();
  const app = renderApp({
    shellExtension: probe,
    path: `${path}${search}`,
    createPluginHost: () =>
      createTestPluginHost({
        deriveStats: () => Promise.resolve(derived),
        describeRolls: () => Promise.resolve([]),
      }),
    fetchGraphQL: createFixtureApi({
      campaigns: [
        campaignFixture({
          ruleSystem: { __typename: 'RuleSystem', id: 'salt-road', name: 'Salt Road' },
          rulePlugin,
          characters,
        }),
      ],
      onMutation: async (name, variables) => {
        await reply;
        return onMutation(name, variables);
      },
    }),
  });
  const inputsOf = (mutation: string) => calls.filter(({ name }) => name === mutation).map(({ input }) => input);
  const changeElsewhere = (draft: CharacterDraft) => {
    characters[0] = { ...characters[0]!, state: JSON.stringify(draft) };
  };
  return { ...app, user: userEvent.setup(), fail, hasUnsavedInput, inputsOf, changeElsewhere };
}

const group = (name: string) => screen.findByRole('region', { name });
const button = (name: string) => screen.queryByRole('button', { name });
const factsOf = (region: HTMLElement) =>
  within(region)
    .getAllByRole('term')
    .map((term) => `${term.textContent}: ${term.nextElementSibling!.textContent}`);
const aliasesBlock = () => screen.queryByRole('textbox', { name: 'Aliases' });

describe('The details of a character on the sheet', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('shows each section as a group with every detail, the values of the rules without a pencil', async () => {
    const { container } = setUp({ details: { faith: 'Salt' } });

    const person = await group('Person');
    expect(factsOf(person)).toEqual(['Faith: Salt', 'Creed: —', 'Stature: Small', 'Further names: —']);
    expect(screen.getAllByRole('heading', { level: 2 }).map(({ textContent }) => textContent)).toEqual(
      expect.arrayContaining(['Person', 'Nature', 'Looks']),
    );
    expect(screen.getByRole('button', { name: 'Change Person' })).toBeInTheDocument();
    expect(button('Change Stature')).not.toBeInTheDocument();
    expect(button('Add Ideals')).toBeInTheDocument();
    expect(button('Add Flaws')).toBeInTheDocument();
    expect(button('Add Looks')).toBeInTheDocument();
    expect(aliasesBlock()).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('filters the groups and keeps the filter in the address', async () => {
    const { user, router } = setUp();

    await user.click(await screen.findByRole('radio', { name: 'Nature' }));

    expect(router.state.location.search).toBe('?tab=story&section=nature');
    expect(screen.queryByRole('region', { name: 'Person' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Nature' })).toBeInTheDocument();
    expect(aliasesBlock()).not.toBeInTheDocument();
  });

  it('changes the short details of a group in a dialog, sends only what changed and can undo it', async () => {
    const { user, inputsOf } = setUp({ details: { faith: 'Salt' } });

    const pencil = await screen.findByRole('button', { name: 'Change Person' });
    await user.click(pencil);
    const dialog = await screen.findByRole('dialog', { name: 'Person' });
    expect(within(dialog).queryByRole('textbox', { name: 'Stature' })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('combobox', { name: 'Creed' }));
    await user.click(await screen.findByRole('option', { name: 'Tide' }));
    await user.type(within(dialog).getByRole('textbox', { name: 'Further names' }), 'The Grey{Enter}');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(inputsOf('changeCharacterDetails')).toEqual([
      { id: 'character-1', changes: [{ fieldId: 'creed', text: 'tide' }] },
    ]);
    expect(inputsOf('changeCharacterAliases')).toEqual([{ id: 'character-1', aliases: ['The Grey'] }]);
    expect(factsOf(await group('Person'))).toContain('Creed: Tide');
    await waitFor(() => expect(pencil).toHaveFocus());

    await user.click(await findUndoButton());

    await waitFor(() => expect(factsOf(screen.getByRole('region', { name: 'Person' }))).toContain('Creed: —'));
    expect(inputsOf('changeCharacterDetails')[1]).toEqual({
      id: 'character-1',
      changes: [{ fieldId: 'creed', text: null }],
    });
    await waitFor(() => expect(inputsOf('changeCharacterAliases')[1]).toEqual({ id: 'character-1', aliases: [] }));
  });

  it('keeps the dialog open after a refusal and does not send what is saved again', async () => {
    const { user, inputsOf, fail } = setUp();
    fail.set('changeCharacterAliases', 'The names could not be stored.');

    await user.click(await screen.findByRole('button', { name: 'Change Person' }));
    const dialog = await screen.findByRole('dialog', { name: 'Person' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Faith' }), 'Salt');
    await user.type(within(dialog).getByRole('textbox', { name: 'Further names' }), 'The Grey{Enter}');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(await within(dialog).findByText('The names could not be stored.')).toBeInTheDocument();
    fail.delete('changeCharacterAliases');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(inputsOf('changeCharacterDetails')).toHaveLength(1);
  });

  it('keeps an option the plugin no longer knows and does not send it', async () => {
    const { user, inputsOf } = setUp({ details: { creed: 'ember' } });

    await user.click(await screen.findByRole('button', { name: 'Change Person' }));
    const dialog = await screen.findByRole('dialog', { name: 'Person' });
    expect(within(dialog).getByRole('combobox', { name: 'Creed' })).toHaveTextContent('ember');
    await user.type(within(dialog).getByRole('textbox', { name: 'Faith' }), 'Salt');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(inputsOf('changeCharacterDetails')).toEqual([
        { id: 'character-1', changes: [{ fieldId: 'faith', text: 'Salt' }] },
      ]),
    );
  });

  it('takes in fields that appear while the dialog is open and sends only the touched ones', async () => {
    const [create] = detailsPack.workflows!;
    const later = ['oath', 'guild'];
    const sections = detailsPack.sheet!.sections.map((section) =>
      section.id === 'person'
        ? {
            ...section,
            fields: [
              ...section.fields,
              ...later.map((id) => ({ id, widget: 'text' as const, bind: `data.details.${id}`, hideEmpty: true })),
            ],
          }
        : section,
    );
    const step = {
      id: 'later',
      kind: 'text' as const,
      label: { en: 'Later' },
      when: { value: 'level', min: 2 },
      fields: later.map((id) => ({ id, label: { en: id }, section: 'person', maxLength: 20 })),
    };
    const { promise: reply, resolve: answer } = deferred<void>();
    const { user, inputsOf, changeElsewhere } = setUp({
      reply,
      bundle: {
        ...detailsBundle,
        pack: {
          ...detailsPack,
          sheet: { ...detailsPack.sheet!, sections },
          workflows: [{ ...create!, steps: [...create!.steps, step] }],
        },
      },
    });

    await user.click(await screen.findByRole('button', { name: 'Add Ideals' }));
    await user.type(screen.getByRole('textbox', { name: 'Ideals' }), 'Freedom');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await user.click(screen.getByRole('button', { name: 'Change Person' }));
    const dialog = await screen.findByRole('dialog', { name: 'Person' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Faith' }), 'Salt');
    changeElsewhere({ ...hero({ oath: 'Old vow', guild: 'Ropers' }), level: 2 });
    answer();

    const oath = await within(dialog).findByRole('textbox', { name: 'oath' });
    expect(oath).toHaveValue('Old vow');
    expect(within(dialog).getByRole('textbox', { name: 'Faith' })).toHaveValue('Salt');
    await user.clear(oath);
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(inputsOf('changeCharacterDetails')).toHaveLength(2));
    expect(inputsOf('changeCharacterDetails')[1]).toEqual({
      id: 'character-1',
      changes: [
        { fieldId: 'faith', text: 'Salt' },
        { fieldId: 'oath', text: null },
      ],
    });
  });

  it('edits a long text in place, keeps blank lines and gives the focus back', async () => {
    const { user, inputsOf } = setUp({ details: { flaws: 'Proud' } });

    await user.click(await screen.findByRole('button', { name: 'Add Ideals' }));
    const input = screen.getByRole('textbox', { name: 'Ideals' });
    expect(input).toHaveFocus();
    await user.type(input, 'One{Enter}{Enter}Two');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    const pencil = await screen.findByRole('button', { name: 'Change Ideals' });
    await waitFor(() => expect(pencil).toHaveFocus());
    expect(inputsOf('changeCharacterDetails')).toEqual([
      { id: 'character-1', changes: [{ fieldId: 'ideals', text: 'One\n\nTwo' }] },
    ]);
    expect(screen.getByText(/One/).textContent).toBe('One\n\nTwo');

    await user.click(pencil);
    await user.clear(screen.getByRole('textbox', { name: 'Ideals' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Add Ideals' })).toHaveFocus());
  });

  it.each(['has finished', 'is still running'])('stores the shown text when an undo %s', async (undoing) => {
    const { user, inputsOf } = setUp({ details: { flaws: 'Order' } });

    await user.click(await screen.findByRole('button', { name: 'Change Flaws' }));
    const former = new Set(screen.queryAllByText('Flaws changed'));
    await user.type(screen.getByRole('textbox', { name: 'Flaws' }), ' and law');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    const newToast = () => screen.queryAllByText('Flaws changed').find((title) => !former.has(title));
    await waitFor(() => expect(newToast()).toBeDefined());
    const undo = await findUndoButton(newToast()!.closest('li')!);
    await user.click(await screen.findByRole('button', { name: 'Change Flaws' }));
    fireEvent.click(undo);
    if (undoing === 'has finished') {
      await waitFor(() => expect(inputsOf('changeCharacterDetails')).toHaveLength(2));
      await act(() => new Promise((resolve) => setTimeout(resolve)));
    }
    expect(screen.getByRole('textbox', { name: 'Flaws' })).toHaveValue('Order and law');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Flaws' })).not.toBeInTheDocument());
    expect(await screen.findByText('Order and law')).toBeInTheDocument();
    expect(inputsOf('changeCharacterDetails').at(-1)).toEqual({
      id: 'character-1',
      changes: [{ fieldId: 'flaws', text: 'Order and law' }],
    });
    expect(inputsOf('changeCharacterDetails')).toHaveLength(3);
  });

  it('gives the focus back after cancel and stores nothing', async () => {
    const { user, inputsOf } = setUp({ details: { flaws: 'Proud' } });

    await user.click(await screen.findByRole('button', { name: 'Change Flaws' }));
    await user.type(screen.getByRole('textbox', { name: 'Flaws' }), ' and loud');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Change Flaws' })).toHaveFocus());
    expect(screen.getByText('Proud')).toBeInTheDocument();
    expect(inputsOf('changeCharacterDetails')).toEqual([]);
  });

  it('names a group with one text of the same name only once, with the pencil at the heading', async () => {
    const { user } = setUp({ details: { looks: 'Tall' } });

    const looks = await group('Looks');
    expect(within(looks).getAllByText('Looks')).toHaveLength(1);
    await user.click(within(looks).getByRole('button', { name: 'Change Looks' }));
    await user.click(within(looks).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(within(looks).getByRole('button', { name: 'Change Looks' })).toHaveFocus());
  });

  it('keeps unsaved text across the tab, the filter and the layout', async () => {
    const width = stubElementWidth(1200);
    const { user, hasUnsavedInput } = setUp({ details: { homeland: 'Coast' } });

    await user.click(await screen.findByRole('button', { name: 'Add Ideals' }));
    await user.type(screen.getByRole('textbox', { name: 'Ideals' }), 'Freedom');
    await user.click(screen.getByRole('button', { name: 'Add Flaws' }));
    await user.type(screen.getByRole('textbox', { name: 'Flaws' }), 'Pride');
    expect(hasUnsavedInput()).toBe(true);

    await user.click(screen.getByRole('tab', { name: 'Other' }));
    await user.click(screen.getByRole('tab', { name: 'Story' }));
    await user.click(screen.getByRole('radio', { name: 'Looks' }));
    await user.click(screen.getByRole('radio', { name: 'All' }));
    width.resize(390);

    expect(await screen.findByRole('textbox', { name: 'Ideals' })).toHaveValue('Freedom');
    expect(screen.getByRole('textbox', { name: 'Flaws' })).toHaveValue('Pride');
    expect(hasUnsavedInput()).toBe(true);
  });

  it('prints every group like for a reader and comes back with the filter and the open text', async () => {
    const { user } = setUp({
      details: { faith: 'Salt', flaws: 'Proud' },
      character: { aliases: ['The Grey'] },
      search: '?tab=story&section=nature',
    });
    await user.click(await screen.findByRole('button', { name: 'Add Ideals' }));
    await user.type(screen.getByRole('textbox', { name: 'Ideals' }), 'Freedom');

    act(() => void window.dispatchEvent(new Event('beforeprint')));

    expect(screen.queryByRole('radiogroup', { name: 'Filter sections' })).not.toBeInTheDocument();
    expect(factsOf(screen.getByRole('region', { name: 'Person' }))).toEqual(['Faith: Salt', 'Stature: Small']);
    expect(screen.getByText('Proud')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Change|Add) / })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Ideals' })).not.toBeInTheDocument();
    expect(screen.queryByText('—')).not.toBeInTheDocument();
    expect(aliasesBlock()).not.toBeInTheDocument();

    act(() => void window.dispatchEvent(new Event('afterprint')));

    expect(screen.getByRole('radio', { name: 'Nature' })).toBeChecked();
    expect(screen.getByRole('textbox', { name: 'Ideals' })).toHaveValue('Freedom');
    expect(aliasesBlock()).not.toBeInTheDocument();
  });

  it('does not bring up the aliases block while a group without content is left out of the print', async () => {
    setUp({ derived: { values: {} } });
    await group('Person');
    await waitFor(() => expect(aliasesBlock()).not.toBeInTheDocument());

    act(() => void window.dispatchEvent(new Event('beforeprint')));

    expect(screen.queryByRole('region', { name: 'Person' })).not.toBeInTheDocument();
    expect(aliasesBlock()).not.toBeInTheDocument();
    act(() => void window.dispatchEvent(new Event('afterprint')));
  });

  it('keeps the text after a refused save', async () => {
    const { user, fail } = setUp();
    fail.set('changeCharacterDetails', 'This text could not be stored.');

    await user.click(await screen.findByRole('button', { name: 'Add Ideals' }));
    await user.type(screen.getByRole('textbox', { name: 'Ideals' }), 'Freedom');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('This text could not be stored.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Ideals' })).toHaveValue('Freedom');
  });

  it('says by how much a text is too long, without cutting it', async () => {
    const { user } = setUp();

    await user.click(await screen.findByRole('button', { name: 'Add Ideals' }));
    await user.click(screen.getByRole('textbox', { name: 'Ideals' }));
    await user.paste('x'.repeat(43));

    expect(screen.getByText('3 characters too long')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Ideals' })).toHaveValue('x'.repeat(43));
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it.each([
    [
      'an open change',
      { draft: workflowDraftFixture({ workflowId: 'create', stepId: 'details', state: JSON.stringify(hero({})) }) },
      'These details cannot be changed while there are changes that are not finished.',
    ],
    [
      'an open migration',
      {
        migrationHold: {
          __typename: 'MigrationHold',
          reason: 'LOCKED_CONTENT',
          targetVersion: '2.0.0',
          books: [],
          entries: [],
        },
      },
      'These details cannot be changed until the character is converted to the new version of the rules.',
    ],
    ['a dead character', { status: 'DEAD' }, 'These details cannot be changed for a dead or retired character.'],
  ])('says why nothing can be changed with %s, and keeps the aliases block', async (_, character, reason) => {
    setUp({ character });

    expect(await screen.findByText(reason)).toBeInTheDocument();
    expect(factsOf(await group('Person'))).toContain('Faith: —');
    expect(button('Change Person')).not.toBeInTheDocument();
    expect(button('Add Ideals')).not.toBeInTheDocument();
    expect(aliasesBlock()).toBeInTheDocument();
  });

  it('shows a reader only what is filled in', async () => {
    setUp({ details: { flaws: 'Proud' }, character: { viewerCanEdit: false, aliases: ['The Grey'] } });

    expect(factsOf(await group('Person'))).toEqual(['Stature: Small', 'Further names: The Grey']);
    expect(screen.getByText('Proud')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Looks' })).not.toBeInTheDocument();
    expect(screen.queryByText('—')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Change|Add) / })).not.toBeInTheDocument();
  });

  it('shows a reader no dash for an empty value of the rules', async () => {
    setUp({ details: { faith: 'Salt' }, derived: { values: {} }, character: { viewerCanEdit: false } });

    expect(factsOf(await group('Person'))).toEqual(['Faith: Salt']);
    expect(screen.queryByText('—')).not.toBeInTheDocument();
  });

  it('keeps no group alive for a reader with only an empty value of the rules', async () => {
    setUp({ details: { flaws: 'Proud' }, derived: { values: {} }, character: { viewerCanEdit: false } });

    expect(await screen.findByText('Proud')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Person' })).not.toBeInTheDocument();
  });

  it('shows an editor an empty value of the rules as a dash', async () => {
    setUp({ derived: { values: {} } });

    expect(factsOf(await group('Person'))).toContain('Stature: —');
  });

  it('leaves the block with the aliases for a plugin without the widget', async () => {
    const sections = detailsPack.sheet!.sections.map((section) => ({
      ...section,
      fields: section.fields.filter(({ widget }) => widget !== 'aliases'),
    }));
    setUp({
      bundle: { ...detailsBundle, pack: { ...detailsPack, sheet: { ...detailsPack.sheet!, sections } } },
    });

    await group('Person');
    expect(aliasesBlock()).toBeInTheDocument();
  });

  it('looks as before for a plugin that puts no field into a section', async () => {
    const [create] = detailsPack.workflows!;
    const sections = detailsPack.sheet!.sections.filter(({ id }) => id !== 'person');
    const fields = create!.steps[0]!.fields!.map((field) => ({ ...field, section: undefined }));
    setUp({
      details: { flaws: 'Proud' },
      character: { viewerIsOwner: false },
      bundle: {
        ...detailsBundle,
        pack: {
          ...detailsPack,
          sheet: { ...detailsPack.sheet!, sections },
          workflows: [{ ...create!, steps: [{ ...create!.steps[0]!, fields }] }],
        },
      },
    });

    expect(await screen.findByText('Proud')).toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Looks' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Add / })).not.toBeInTheDocument();
    expect(aliasesBlock()).toBeInTheDocument();
  });

  it('keeps the aliases block while the sheet keeps the other tab open', async () => {
    setUp({ details: { homeland: 'Coast' }, search: '?tab=other' });

    await screen.findByRole('tab', { name: 'Story' });
    await waitFor(() => expect(aliasesBlock()).not.toBeInTheDocument());
  });
});

describe('The details of a character beyond the character page', () => {
  const commandBar = '{Control>}{Shift>}P{/Shift}{/Control}';

  it('keeps the text readable and only stops saving when the character gets blocked', async () => {
    const { user } = setUp();

    await user.click(await screen.findByRole('button', { name: 'Add Ideals' }));
    await user.type(screen.getByRole('textbox', { name: 'Ideals' }), 'Freedom');
    await user.click(screen.getByRole('button', { name: 'Actions for Aria' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Status' }));
    const retired = await screen.findByRole('menuitemradio', { name: 'Retired' });
    act(() => retired.focus());
    await user.keyboard('{Enter}');

    expect(
      await screen.findByText('These details cannot be changed for a dead or retired character.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Ideals' })).toHaveValue('Freedom');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(aliasesBlock()).toBeInTheDocument();
  });

  it('runs the command of a text from another tab: opens its tab, clears the filter and focuses it', async () => {
    const { user, router } = setUp({ details: { homeland: 'Coast' }, search: '?tab=other&section=looks' });

    await screen.findByRole('tab', { name: 'Story' });
    await user.keyboard(commandBar);
    const bar = await screen.findByRole('dialog', { name: 'Command bar' });
    await user.keyboard('Change Ideals');
    await user.click(await within(bar).findByRole('option', { name: /Change Ideals/ }));

    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Ideals' })).toHaveFocus());
    expect(router.state.location.search).toBe('?tab=story');
  });

  it('shows the aliases to a reader of the side panel, without a pencil', async () => {
    setUp({
      character: { viewerCanEdit: false, aliases: ['The Grey'] },
      search: '?tool=details&entry=character%3Acharacter-1',
    });

    const panel = await findDetails('Aria');
    await userEvent.click(await within(panel).findByRole('tab', { name: 'Story' }));

    expect(await within(panel).findByText('The Grey')).toBeInTheDocument();
    expect(within(panel).queryByRole('button', { name: /^(Change|Add) / })).not.toBeInTheDocument();
  });

  it('groups the fields of the creation like the sheet', async () => {
    const draft = workflowDraftFixture({ workflowId: 'create', stepId: 'details', state: JSON.stringify(hero({})) });
    setUp({ character: { status: 'DRAFT', state: null, draft }, search: '/workflow' });

    const person = await screen.findByRole('group', { name: 'Person' });
    expect(within(person).getByRole('textbox', { name: 'Faith' })).toBeInTheDocument();
    expect(within(person).getByRole('combobox', { name: 'Creed' })).toBeInTheDocument();
    expect(
      screen
        .getAllByRole('heading', { level: 3 })
        .map(({ textContent }) => textContent)
        .filter((name) => ['Person', 'Nature', 'Looks'].includes(name!)),
    ).toEqual(['Person', 'Nature', 'Looks']);
    const homeland = screen.getByRole('textbox', { name: 'Homeland' });
    expect(homeland.compareDocumentPosition(person)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});
