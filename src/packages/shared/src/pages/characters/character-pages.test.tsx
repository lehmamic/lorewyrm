import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { GraphQLResponse } from 'relay-runtime';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, Choice, PluginBundle, StepIssue } from '@lorewyrm/plugin-api';

import { Locale } from '../../i18n/locale';
import { PluginError } from '../../rule-engine/plugin-error';
import { PluginErrorKind } from '../../rule-engine/plugin-error-kind';
import type { PluginHost } from '../../rule-engine/plugin-host';
import {
  assignmentFixture,
  type CampaignFixture,
  campaignFixture,
  characterCampaignFixture,
  type CharacterFixture,
  characterFixture,
  createFixtureApi,
  memberFixture,
  membershipFixture,
  ownerFixture,
  workflowDraftFixture,
} from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import {
  abortedPluginAnswer,
  answering,
  failedAnswer,
  failedPlugin,
  unexpectedAnswer,
} from '../../test/failed-answers';
import { renderApp } from '../../test/render-app';
import {
  createTestPluginHost,
  rulePluginFixture,
  testBundle,
  testBundleWithPackEntries,
} from '../../test/test-plugin-host';
import { isInAppTheme, scopeOf, surfaceOf, testSurface, themed } from '../../test/themed-plugin';
import { autosaveDelay } from '../../workflows/use-workflow-draft';

const list = '/campaigns/campaign-1/characters';
const page = `${list}/character-1`;
const workflow = `${page}/workflow`;
const dnd = testBundleWithPackEntries('dnd-2024');
const mausritter = testBundle('mausritter');

const empty: CharacterDraft = {
  systemId: 'dnd-2024',
  level: 1,
  values: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  choices: {},
  entries: [],
};
const fighter: CharacterDraft = { ...empty, entries: [{ id: 'dnd-2024:class:fighter' }] };

function draftAt(stepId: string, state: CharacterDraft = empty, workflowId = 'create') {
  return workflowDraftFixture({ workflowId, stepId, state: JSON.stringify(state) });
}

function setUp(
  path: string,
  characters: CharacterFixture[],
  {
    bundle = dnd,
    host,
    locale,
    campaign = {},
    others = [],
    ownCharacters = [],
    hasPlugin = true,
    answers = {},
  }: {
    bundle?: PluginBundle;
    host?: Partial<PluginHost>;
    locale?: Locale;
    campaign?: Partial<Record<string, unknown>>;
    others?: CampaignFixture[];
    ownCharacters?: CharacterFixture[];
    hasPlugin?: boolean;
    answers?: Record<string, GraphQLResponse | Error>;
  } = {},
) {
  const rulePlugin = rulePluginFixture(bundle);
  characters.forEach((character) => {
    character.rulePlugin ??= hasPlugin ? rulePlugin : null;
    character.calculation ??= {
      __typename: 'CharacterCalculation',
      pluginVersion: bundle.manifest.version,
      stats: JSON.stringify({ values: {} }),
      rolls: '[]',
    };
  });
  const { onMutation, calls, fail } = createCharacterMutations(characters, empty, rulePlugin, ownCharacters);
  const campaigns = [
    campaignFixture({
      ruleSystem: { __typename: 'RuleSystem', id: bundle.manifest.id, name: 'Rules' },
      rulePlugin,
      characters,
      ...campaign,
    }),
    ...others,
  ];
  const fetchGraphQL = vi.fn(
    answering(createFixtureApi({ campaigns, characters: ownCharacters, onMutation }), answers),
  );
  const app = renderApp({
    path,
    locale,
    createPluginHost: () => createTestPluginHost([], host),
    fetchGraphQL,
  });

  return {
    ...app,
    fetchGraphQL,
    user: userEvent.setup(),
    calls,
    fail,
    saves: () => calls.filter(isSave).map(({ input }) => input),
  };
}

function isSave({ name }: { name: string }) {
  return name === 'saveCharacterDraft';
}

function stateOf(save: { state?: string } | undefined) {
  return JSON.parse(save!.state!) as CharacterDraft;
}

type User = ReturnType<typeof userEvent.setup>;

async function openMenu(user: User, name: string) {
  await user.click(await screen.findByRole('button', { name: `Actions for ${name}` }));
}

// The head of the page moves into the sheet, so its buttons are built anew once the sheet is calculated.
const sheetIsShown = () => screen.findByRole('region', { name: 'Overview' });

async function choose(user: User, label: string, option: string | RegExp) {
  await user.click(await screen.findByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

const englishNames = { pen: 'Change name and picture', field: 'What is your character called?', review: /Review/ };
const germanNames = { pen: 'Name und Bild ändern', field: 'Wie heisst dein Charakter?', review: /Übersicht/ };

// Names the character in the first step and comes back to the review.
async function nameAndReview(user: User, labels = englishNames) {
  await user.click(await screen.findByRole('button', { name: labels.pen }));
  await user.type(await screen.findByRole('textbox', { name: labels.field }), 'Aria');
  await user.click(screen.getByRole('button', { name: labels.review }));
}

const members = membershipFixture('Campaign', {
  members: [memberFixture(), memberFixture({ userId: 'user-2', displayName: 'Ada', role: 'PLAYER', isViewer: false })],
});
const secondTable = campaignFixture({ id: 'campaign-2', name: 'Second Table' });
const active = { name: 'Aria', status: 'ACTIVE', state: JSON.stringify(fighter), draft: null };
const mouse = { systemId: 'mausritter', values: {}, choices: {}, entries: [{ id: 'mausritter:body:mouse' }] };
const activeMouse = {
  ...active,
  ruleSystem: { __typename: 'RuleSystem', id: 'mausritter', name: 'Mausritter' },
  state: JSON.stringify(mouse),
};

describe('CampaignCharactersPage', () => {
  it('shows the characters and continues a draft', async () => {
    const { container, user, router } = setUp(list, [
      characterFixture(),
      characterFixture({ id: 'character-2', name: 'Aria', status: 'ACTIVE', state: '{}', draft: null }),
    ]);

    const characters = await screen.findByRole('list', { name: 'Characters' });
    const [draft, ready] = within(characters).getAllByRole('listitem');
    expect(draft).toHaveTextContent('Unnamed character');
    expect(draft).toHaveTextContent('In creation');
    expect(ready).toHaveTextContent('Aria');
    expect(within(ready!).queryByRole('link', { name: /Continue/ })).not.toBeInTheDocument();
    const modes = screen.getByRole('navigation', { name: 'Campaign modes' });
    expect(within(modes).getByRole('link', { name: 'Characters' })).toHaveAttribute('aria-current', 'page');
    await expectNoAxeViolations(container);

    await user.click(within(draft!).getByRole('link', { name: 'Continue Unnamed character' }));
    expect(router.state.location.pathname).toBe(workflow);
  });

  it('creates a character and opens the first step', async () => {
    const { user, router, calls } = setUp(list, [], { campaign: { viewerCanEdit: false } });

    await user.click(await screen.findByRole('button', { name: 'Create character' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Class' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(workflow);
    expect(calls[0]).toEqual({
      name: 'startCharacter',
      input: { campaignId: 'campaign-1', workflowId: 'create' },
    });
  });

  it('explains why no character can be created', async () => {
    setUp(list, [], { bundle: testBundle('shadowrun-6') });

    expect(await screen.findByText(/cannot create characters yet/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create character' })).not.toBeInTheDocument();
  });

  it('deletes at once and restores on undo', async () => {
    const { user, calls } = setUp(list, [characterFixture({ name: 'Aria' })]);

    await openMenu(user, 'Aria');
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    expect(await screen.findByText('Deleted Aria')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Aria' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Undo/ }));
    expect(await screen.findByRole('link', { name: 'Aria' })).toBeInTheDocument();
    expect(calls.map(({ name }) => name)).toEqual(['deleteCharacter', 'restoreCharacter']);
  });

  it('gives no way to change the character of someone else', async () => {
    setUp(list, [
      characterFixture({
        ...active,
        owner: ownerFixture('user-2', 'Ada'),
        viewerIsOwner: false,
        viewerCanEdit: false,
        migrationHold: { __typename: 'MigrationHold', reason: 'FAILED' },
      }),
    ]);

    expect(await screen.findByRole('link', { name: 'Aria' })).toBeInTheDocument();
    expect(screen.getByText('Played by Ada')).toBeVisible();
    expect(screen.queryByText('Former rules version')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Actions for Aria' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Continue/ })).not.toBeInTheDocument();
  });
});

describe('CampaignCharactersPage for a game master', () => {
  it('creates a character for nobody yet, without asking for the player first', async () => {
    const { user, calls, router } = setUp(list, [], { campaign: { membership: members } });

    await user.click(await screen.findByRole('button', { name: 'Create character' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(workflow));
    expect(calls[0]).toEqual({ name: 'startCampaignCharacter', input: { campaignId: 'campaign-1', ownerId: null } });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('gives a character to a player and takes it back on undo', async () => {
    const { user, calls } = setUp(
      list,
      [characterFixture({ ...active, owner: null, viewerIsOwner: false, viewerCanChangeOwner: true })],
      { campaign: { membership: members } },
    );
    expect(await screen.findByText('No player yet')).toBeInTheDocument();

    await openMenu(user, 'Aria');
    expect(screen.queryByRole('menuitem', { name: 'Take out of the campaign' })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('menuitem', { name: 'Change player…' }));
    await choose(user, 'Player', 'Ada');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Played by Ada')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Undo/ }));
    expect(await screen.findByText('No player yet')).toBeInTheDocument();
    expect(calls.map(({ input }) => input.ownerId)).toEqual(['user-2', null]);
  });

  it('cannot undo taking out the character of a player', async () => {
    const { user, calls } = setUp(list, [
      characterFixture({ ...active, owner: ownerFixture('user-2', 'Ada'), viewerIsOwner: false }),
    ]);

    await openMenu(user, 'Aria');
    await user.click(await screen.findByRole('menuitem', { name: 'Take out of the campaign' }));

    expect(await screen.findByText('The player can assign the character again.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Undo/ })).not.toBeInTheDocument();
    expect(calls.map(({ name }) => name)).toEqual(['removeCharacterFromCampaign']);
  });
});

describe('Assigning and copying a character', () => {
  it('assigns an own character and names the campaign it leaves', async () => {
    const own = characterFixture({
      ...active,
      id: 'character-9',
      currentCampaign: characterCampaignFixture({ campaignId: 'campaign-2', name: 'Second Table' }),
    });
    const hidden = [
      characterFixture({ ...active, id: 'character-7', name: 'Dead one', status: 'DEAD', currentCampaign: null }),
      characterFixture({
        ...active,
        id: 'character-8',
        name: 'Mouse',
        currentCampaign: null,
        ruleSystem: { __typename: 'RuleSystem', id: 'mausritter', name: 'Mausritter' },
      }),
    ];
    const { user, calls } = setUp(list, [own], { campaign: { characters: [] }, ownCharacters: [own, ...hidden] });

    await user.click(await screen.findByRole('button', { name: 'Assign my character' }));
    const character = await screen.findByRole('combobox', { name: 'Character' });
    expect(character).toHaveTextContent('Aria');
    expect(character).toHaveAccessibleDescription('Leaves Second Table and keeps it as history.');
    await user.click(character);
    expect(screen.getAllByRole('option')).toHaveLength(1);
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Assign character' }));

    expect(await screen.findByText('Aria now plays in The Sunken Crown')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Undo/ }));
    await waitFor(() =>
      expect(calls.map(({ input }) => input)).toEqual([
        { id: 'character-9', campaignId: 'campaign-1' },
        { id: 'character-9', campaignId: 'campaign-2' },
      ]),
    );
  });

  it('drops the preselected character when it is no longer available', async () => {
    const own = (id: string, name: string) => characterFixture({ ...active, id, name, currentCampaign: null });
    const ownCharacters = [own('character-7', 'Aria')];
    const { user, calls } = setUp(list, [], { ownCharacters });
    await user.click(await screen.findByRole('button', { name: 'Assign my character' }));
    expect(await screen.findByRole('combobox', { name: 'Character' })).toHaveTextContent('Aria');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    ownCharacters.splice(0, 1, own('character-8', 'Bram'), own('character-9', 'Cleo'));
    await user.click(screen.getByRole('button', { name: 'Assign my character' }));

    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Character' })).not.toHaveTextContent('Aria'));
    expect(screen.getByRole('button', { name: 'Assign character' })).toBeDisabled();
    await choose(user, 'Character', 'Cleo');
    await user.click(screen.getByRole('button', { name: 'Assign character' }));
    await user.click(await screen.findByRole('button', { name: /Undo/ }));
    await waitFor(() =>
      expect(calls).toEqual([
        { name: 'assignCharacter', input: { id: 'character-9', campaignId: 'campaign-1' } },
        { name: 'removeCharacterFromCampaign', input: { id: 'character-9' } },
      ]),
    );
  });

  it('says when there is nothing to assign', async () => {
    const { user } = setUp(list, []);

    await user.click(await screen.findByRole('button', { name: 'Assign my character' }));

    expect(await screen.findByText('You have no other active character with this rule system.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Assign character' })).not.toBeInTheDocument();
  });

  it('copies a character and deletes the copy on undo', async () => {
    const { container, user, calls } = setUp(list, [characterFixture(active)], { others: [secondTable] });

    await openMenu(user, 'Aria');
    await user.click(await screen.findByRole('menuitem', { name: 'Copy to another campaign…' }));
    expect(await screen.findByRole('combobox', { name: 'Campaign' })).toHaveTextContent('Second Table');
    await expectNoAxeViolations(container);
    await user.click(screen.getByRole('button', { name: 'Copy character' }));

    expect(await screen.findByText('Copied Aria to Second Table')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open the copy' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Undo/ }));
    await waitFor(() =>
      expect(calls).toEqual([
        { name: 'transferCharacter', input: { id: 'character-1', campaignId: 'campaign-2' } },
        { name: 'deleteCharacter', input: { id: 'character-copy' } },
      ]),
    );
  });

  it('offers the character of somebody else only campaigns the game master leads with that player', async () => {
    const { user } = setUp(
      list,
      [characterFixture({ ...active, owner: ownerFixture('user-2', 'Ada'), viewerIsOwner: false })],
      {
        others: [
          secondTable,
          campaignFixture({ id: 'campaign-3', name: 'Only a player', viewerCanEdit: false, membership: members }),
          campaignFixture({ id: 'campaign-4', name: 'Fourth Table', membership: members }),
        ],
      },
    );

    await openMenu(user, 'Aria');
    await user.click(await screen.findByRole('menuitem', { name: 'Copy to another campaign…' }));
    await user.click(await screen.findByRole('combobox', { name: 'Campaign' }));

    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Fourth Table']);
  });
});

describe('CharacterPage', () => {
  it('shows the sheet of a finished character', async () => {
    const { container } = setUp(page, [
      characterFixture({ name: 'Aria', status: 'ACTIVE', state: JSON.stringify(fighter), draft: null }),
    ]);

    await sheetIsShown();
    expect(screen.getByRole('heading', { level: 1, name: 'Aria' })).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'Overview' })).toHaveTextContent('Armor Class');
    expect(screen.queryByRole('link', { name: 'Continue' })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('offers to continue an open draft', async () => {
    setUp(page, [characterFixture({ draft: draftAt('background', fighter) })]);

    expect(await screen.findByText('This character is not finished yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Continue' })).toHaveAttribute('href', workflow);
  });

  it('starts a flow of the plugin', async () => {
    const { user, router, calls } = setUp(page, [characterFixture({ ...activeMouse, name: null })], {
      bundle: mausritter,
    });

    await screen.findByRole('region', { name: 'Hit protection' });
    await user.click(screen.getByRole('button', { name: 'Rest' }));

    expect(await screen.findByRole('radio', { name: 'Short rest' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(workflow);
    expect(calls[0]?.input).toEqual({ id: 'character-1', workflowId: 'rest' });
  });

  it('shows not found for an unknown character', async () => {
    setUp(`${list}/unknown`, []);

    expect(await screen.findByRole('heading', { level: 1, name: 'Not found' })).toBeInTheDocument();
  });

  it('shows the sheet, the origin and the history without a campaign', async () => {
    const { container } = setUp('/characters/character-1', [
      characterFixture({
        ...active,
        currentCampaign: null,
        assignments: [
          assignmentFixture({ endedAt: '2026-11-09T09:00:00Z' }),
          assignmentFixture({
            campaign: characterCampaignFixture({ campaignId: 'campaign-9', name: null, viewerCanOpen: false }),
            endedAt: '2026-11-20T09:00:00Z',
          }),
        ],
        origin: {
          __typename: 'CharacterOrigin',
          campaign: characterCampaignFixture({ name: 'First Table' }),
          transferredAt: '2026-11-02T09:00:00Z',
        },
      }),
    ]);

    expect(await screen.findByRole('region', { name: 'Overview' })).toHaveTextContent('Armor Class');
    expect(screen.getByText('D&D 2024 · No campaign')).toBeInTheDocument();
    const history = screen.getByRole('region', { name: 'Campaign history' });
    expect(history).toHaveTextContent(/Copied from First Table on/);
    expect(within(history).getByText('Deleted campaign')).toBeInTheDocument();
    expect(within(history).getByRole('link', { name: 'The Sunken Crown' })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1',
    );
    await expectNoAxeViolations(container);
  });

  it('keeps the tab of the sheet on the way out of the campaign', async () => {
    const { router } = setUp(`${page}?tab=notes`, [characterFixture({ ...active, currentCampaign: null })]);

    await waitFor(() =>
      expect(router.state.location).toMatchObject({ pathname: '/characters/character-1', search: '?tab=notes' }),
    );
  });

  it('returns a game master to the list after the character left the campaign', async () => {
    const { user, router, calls } = setUp(page, [
      characterFixture({ ...active, owner: ownerFixture('user-2', 'Ada'), viewerIsOwner: false }),
    ]);

    await sheetIsShown();
    await openMenu(user, 'Aria');
    await user.click(await screen.findByRole('menuitem', { name: 'Take out of the campaign' }));

    expect(await screen.findByText('No characters yet')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(list);
    expect(screen.queryByRole('link', { name: 'Aria' })).not.toBeInTheDocument();
    expect(screen.getAllByText('The player can assign the character again.')[0]).toBeInTheDocument();
    expect(calls.map(({ name }) => name)).toEqual(['removeCharacterFromCampaign']);
  });

  it('stays on the sheet when the character cannot be taken out', async () => {
    const { user, router, fail } = setUp(page, [
      characterFixture({ ...active, owner: ownerFixture('user-2', 'Ada'), viewerIsOwner: false }),
    ]);
    fail.set('removeCharacterFromCampaign', 'No connection.');

    await sheetIsShown();
    await openMenu(user, 'Aria');
    await user.click(await screen.findByRole('menuitem', { name: 'Take out of the campaign' }));

    expect(await screen.findByText('No connection.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(page);
    expect(screen.getByRole('heading', { level: 1, name: 'Aria' })).toBeInTheDocument();
  });

  it('changes the status, offers no flow for a dead character and undoes it', async () => {
    const { user, calls } = setUp(page, [characterFixture(activeMouse)], { bundle: mausritter });
    expect(await screen.findByRole('region', { name: 'Hit protection' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rest' })).toBeInTheDocument();

    await openMenu(user, 'Aria');
    await screen.findByRole('menuitem', { name: 'Status' });
    await user.keyboard('{ArrowDown}{ArrowRight}');
    expect(await screen.findByRole('menuitemradio', { name: 'Active' })).toBeChecked();
    await user.keyboard('{ArrowDown}{Enter}');

    expect(await screen.findByText('Status of Aria: Dead')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rest' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Undo/ }));
    expect(await screen.findByRole('button', { name: 'Rest' })).toBeInTheDocument();
    expect(calls.map(({ input }) => input.status)).toEqual(['DEAD', 'ACTIVE']);
  });

  it('returns to the list after a deletion and to the character on undo', async () => {
    const { user, router } = setUp('/characters/character-1', [characterFixture(active)]);

    await sheetIsShown();
    await openMenu(user, 'Aria');
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/characters'));

    await user.click(await screen.findByRole('button', { name: /Undo/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/characters/character-1'));
  });

  it('says when the rule system has no plugin', async () => {
    setUp(page, [characterFixture()], { hasPlugin: false });

    expect(await screen.findByText('This rule system has no plugin')).toBeInTheDocument();
  });
});

describe('CharacterWorkflowPage', () => {
  it('resumes an interrupted creation at its step with its choices', async () => {
    const characters = [characterFixture()];
    const first = setUp(workflow, characters);

    await first.user.click(await screen.findByRole('radio', { name: /Wizard/ }));
    await first.user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Origin: Background' })).toHaveFocus();
    await waitFor(() => expect(first.saves().at(-1)?.stepId).toBe('background'));
    first.unmount();

    const { user } = setUp(workflow, characters);
    expect(await screen.findByRole('heading', { level: 2, name: 'Origin: Background' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Class/ }));
    expect(await screen.findByRole('region', { name: 'Wizard' })).toBeInTheDocument();
  });

  it('saves the last input when the page is left', async () => {
    const { user, saves, router } = setUp(workflow, [characterFixture()]);

    await user.click(await screen.findByRole('radio', { name: /Wizard/ }));
    expect(saves()).toEqual([]);
    await router.navigate('/campaigns');

    await waitFor(() => expect(saves()).toHaveLength(1));
    expect(stateOf(saves()[0]).entries).toEqual([{ id: 'dnd-2024:class:wizard' }]);
  });

  it('saves the last input when the tab is closed', async () => {
    const { user, saves } = setUp(workflow, [characterFixture()]);

    await user.click(await screen.findByRole('radio', { name: /Wizard/ }));
    window.dispatchEvent(new Event('pagehide'));

    await waitFor(() => expect(saves()).toHaveLength(1));
  });

  it('saves a moment after a change and says so', async () => {
    const { user, saves } = setUp(workflow, [characterFixture()]);

    await user.click(await screen.findByRole('radio', { name: /Wizard/ }));

    expect(await screen.findByText('Saved', undefined, { timeout: autosaveDelay * 4 })).toBeInTheDocument();
    expect(saves()).toHaveLength(1);
  });

  it('keeps the input after a failed save and sends it with the next change', async () => {
    const { user, saves, fail } = setUp(workflow, [characterFixture()]);
    fail.set('saveCharacterDraft', 'No connection.');

    await user.click(await screen.findByRole('radio', { name: /Wizard/ }));
    expect(await screen.findByText(/^Could not save/, undefined, { timeout: autosaveDelay * 4 })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Wizard' })).toBeInTheDocument();

    fail.clear();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Saved')).toBeInTheDocument();
    expect(stateOf(saves().at(-1)).entries).toEqual([{ id: 'dnd-2024:class:wizard' }]);
  });

  it('moves on from an unfinished step, marks it and shows what is missing there', async () => {
    const { container, user } = setUp(workflow, [characterFixture()]);

    expect(await screen.findByRole('radio', { name: 'Wizard' })).toBeInTheDocument();
    expect(screen.queryByText('This step is not complete yet')).not.toBeInTheDocument();
    // A step further on says how much it asks for, and can be jumped to.
    expect(await screen.findByRole('button', { name: /Background.*1 open/ })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Origin: Background' })).toHaveFocus();
    const passed = await screen.findByRole('button', { name: /Class.*1 open/ });
    await expectNoAxeViolations(container);

    await user.click(passed);
    expect(await screen.findByText('Choose a class.')).toBeInTheDocument();
    await user.click(await screen.findByRole('radio', { name: 'Wizard' }));
    await waitFor(() => expect(screen.queryByText('Choose a class.')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: /Background.*1 open/ })).toBeInTheDocument();
  });

  it('lists every open step once, leads there and offers the draft instead of finishing', async () => {
    const { container, user, calls } = setUp(workflow, [
      characterFixture({ name: 'Aria', draft: draftAt('review', fighter) }),
    ]);

    const species = /Origin: Species \d+ open Choose a species\./;
    await screen.findByRole('button', { name: species });
    expect(
      screen.getAllByRole('button', { name: /^Class \d+ open .*Skills: (make your choice|.*number of picks)/ }),
    ).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Finish' })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: species }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Origin: Species' })).toHaveFocus();
    expect(calls.map(({ name }) => name)).not.toContain('completeCharacterWorkflow');
  });

  it('shows what is open and takes the focus there when finishing overtakes the check', async () => {
    let finishCheck: (issues: StepIssue[]) => void = () => undefined;
    const checked = new Promise<StepIssue[]>((resolve) => {
      finishCheck = resolve;
    });
    const { user, calls } = setUp(workflow, [characterFixture({ name: 'Aria', draft: draftAt('review', fighter) })], {
      host: { validateStep: () => checked },
    });

    await user.click(await screen.findByRole('button', { name: 'Finish' }));
    finishCheck([{ code: 'missing-choice', message: 'Something is missing.' }]);

    const [point] = await screen.findAllByRole('button', { name: /1 open Something is missing\./ });
    await waitFor(() => expect(point!.closest('[tabindex="-1"]')).toHaveFocus());
    expect(calls.map(({ name }) => name)).not.toContain('completeCharacterWorkflow');
  });

  it('offers the draft instead of finishing a level-up with open points', async () => {
    const { user, calls, router } = setUp(workflow, [
      characterFixture({
        ...active,
        draft: workflowDraftFixture({
          workflowId: 'level-up',
          stepId: 'review',
          state: JSON.stringify({ ...fighter, level: 2 }),
        }),
      }),
    ]);

    await screen.findByRole('button', { name: /^Hit Points \d+ open / });
    expect(screen.queryByRole('button', { name: 'Finish' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save draft' }));

    await waitFor(() => expect(router.state.location.pathname).not.toContain('workflow'));
    expect(calls.map(({ name }) => name)).not.toContain('completeCharacterWorkflow');
  });

  it('leaves out a step without anything to choose', async () => {
    const { user } = setUp(workflow, [characterFixture({ draft: draftAt('class', fighter) })]);

    const steps = within(await screen.findByRole('list', { name: 'Steps' }));
    await waitFor(() => expect(steps.queryByText('Spells')).not.toBeInTheDocument());
    await user.click(await screen.findByRole('button', { name: 'Change Fighter' }));
    await user.click(await screen.findByRole('radio', { name: 'Wizard' }));
    expect(await steps.findByText('Spells')).toBeInTheDocument();
  });

  it('shows an issue next to the value it names when the step is opened again', async () => {
    const bundle: PluginBundle = {
      ...dnd,
      pack: {
        ...dnd.pack,
        workflows: dnd.pack.workflows!.map((flow) => ({
          ...flow,
          steps: flow.steps.map((step) =>
            step.id === 'abilities' ? { id: step.id, label: step.label, kind: 'values', values: ['str', 'dex'] } : step,
          ),
        })),
      },
    };
    const validateStep = () =>
      Promise.resolve([{ code: 'out-of-range', value: 'str', message: 'Strength must be between 3 and 20.' }]);
    const { user } = setUp(workflow, [characterFixture({ draft: draftAt('abilities', fighter) })], {
      bundle,
      host: { validateStep },
    });

    await user.click(await screen.findByRole('button', { name: 'Next' }));
    await user.click(await screen.findByRole('button', { name: 'Back' }));
    await screen.findByText('This step is not complete yet');
    expect(screen.getByRole('spinbutton', { name: 'Strength' })).toHaveAccessibleDescription(/between 3 and 20/);
    expect(screen.getByRole('spinbutton', { name: 'Dexterity' })).not.toHaveAccessibleDescription(/between 3 and 20/);
  });

  it('drops the skills of a class that is replaced', async () => {
    const chosen = {
      ...fighter,
      choices: { 'dnd-2024:class:fighter#skills': { entries: ['dnd-2024:skill:athletics'] } },
    };
    const { user, saves } = setUp(workflow, [characterFixture({ draft: draftAt('class', chosen) })]);

    await user.click(await screen.findByRole('button', { name: 'Change Fighter' }));
    await user.click(screen.getByRole('radio', { name: /Wizard/ }));
    await user.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() => expect(saves().length).toBeGreaterThan(0));
    expect(stateOf(saves().at(-1)).choices).toEqual({});
  });

  it('names and finishes the character', async () => {
    const { user, router, calls } = setUp(workflow, [characterFixture({ draft: draftAt('review', fighter) })], {
      host: { validateStep: () => Promise.resolve([]) },
    });

    await nameAndReview(user);
    await user.click(screen.getByRole('button', { name: 'Finish' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(page));
    await sheetIsShown();
    expect(screen.getByRole('heading', { level: 1, name: 'Aria' })).toBeInTheDocument();
    expect(calls.map(({ name }) => name).filter((name, at, all) => name !== all[at - 1])).toEqual([
      'saveCharacterDraft',
      'completeCharacterWorkflow',
    ]);
  });

  it('asks for a name instead of finishing without one', async () => {
    const { container, user, calls } = setUp(workflow, [characterFixture({ draft: draftAt('review', fighter) })], {
      host: { validateStep: () => Promise.resolve([]) },
    });

    const point = await screen.findByRole('button', { name: /Name 1 open Give the character a name to finish\./ });
    await screen.findByRole('button', { name: 'Save draft' });
    expect(screen.queryByRole('button', { name: 'Finish' })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(calls.map((call) => call.name)).not.toContain('completeCharacterWorkflow');
    await user.click(point);

    expect(await screen.findByRole('heading', { level: 2, name: 'Name' })).toHaveFocus();
    const name = screen.getByRole('textbox', { name: 'What is your character called?' });
    expect(name).toHaveAccessibleDescription(/The character needs a name before you can finish\./);
    expect(name).toHaveAttribute('maxlength', '120');
    expect(name).toBeInvalid();
    await expectNoAxeViolations(container);
  });

  it('keeps the focus in the name field that was opened while the check was still running', async () => {
    let finishCheck: (issues: []) => void = () => undefined;
    const checked = new Promise<[]>((resolve) => {
      finishCheck = resolve;
    });
    const { user } = setUp(workflow, [characterFixture({ draft: draftAt('review', fighter) })], {
      host: { validateStep: () => checked },
    });

    await user.click(await screen.findByRole('button', { name: 'Finish' }));
    await user.click(screen.getByRole('button', { name: /Give the character a name to finish\./ }));
    const name = await screen.findByRole('textbox', { name: 'What is your character called?' });
    await user.click(name);

    finishCheck([]);
    await user.keyboard('Aria');
    expect(name).toHaveFocus();
    expect(name).toHaveValue('Aria');
  });

  it('gives a value back as it was before the flow when its roll is cleared', async () => {
    const roll: Choice = { id: 'strength', type: 'roll', dice: '1d1+1', targets: ['str'], arrange: 'free' };
    const bundle: PluginBundle = {
      ...mausritter,
      pack: {
        ...mausritter.pack,
        values: { ...mausritter.pack.values, str: { label: { en: 'Strength' }, default: 3 } },
        workflows: [
          {
            id: 'rest',
            kind: 'rest',
            label: { en: 'Rest' },
            steps: [{ id: 'recover', kind: 'choices', label: { en: 'Recover' }, choices: [roll] }],
          },
        ],
      },
    };
    const before: CharacterDraft = { systemId: 'mausritter', values: { str: 9 }, choices: {}, entries: [] };
    const { user, saves } = setUp(
      workflow,
      [
        characterFixture({
          ruleSystem: { __typename: 'RuleSystem', id: 'mausritter', name: 'Mausritter' },
          name: 'Pip',
          status: 'ACTIVE',
          state: JSON.stringify(before),
          draft: draftAt(
            'recover',
            { ...before, values: { str: 2 }, choices: { 'rest#strength': { rolls: [2], assign: { str: 2 } } } },
            'rest',
          ),
        }),
      ],
      { bundle },
    );

    await user.click(await screen.findByRole('button', { name: 'Roll 1d1+1 again' }));

    await waitFor(() => expect(saves()).toHaveLength(1), { timeout: autosaveDelay * 4 });
    expect(stateOf(saves()[0]).values).toEqual({ str: 9 });
  });

  it('shows why the server does not finish the character', async () => {
    const { user, fail } = setUp(workflow, [characterFixture({ draft: draftAt('review', fighter) })], {
      host: { validateStep: () => Promise.resolve([]) },
    });
    fail.set('completeCharacterWorkflow', 'Choose a background.');

    await nameAndReview(user);
    await user.click(screen.getByRole('button', { name: 'Finish' }));

    expect(await screen.findByText('Choose a background.')).toBeInTheDocument();
  });

  const finishing = 'useCompleteCharacterWorkflowMutation';
  const ready = () => [characterFixture({ draft: draftAt('review', fighter) })];
  const noIssues = () => Promise.resolve([]);
  const technical = /No data returned|Unexpected Execution Error|source|Failed to fetch|exceeded/;

  async function finishAs(user: User, finish: string, labels?: Parameters<typeof nameAndReview>[1]) {
    await nameAndReview(user, labels);
    await user.click(screen.getByRole('button', { name: finish }));
    return screen.findByRole('alert');
  }

  it.each([
    ['an unexpected error of the server', unexpectedAnswer],
    ['a lost connection', new TypeError('Failed to fetch')],
  ])('shows one general sentence for %s', async (_, answer) => {
    const { user } = setUp(workflow, ready(), {
      host: { validateStep: noIssues },
      answers: { [finishing]: answer },
    });

    const alert = await finishAs(user, 'Finish');

    expect(alert).toHaveTextContent('Something went wrong. Check your connection and try again.');
    expect(alert).not.toHaveTextContent(technical);
  });

  it.each([
    {
      locale: Locale.English,
      names: englishNames,
      finish: 'Finish',
      sentence:
        'The rule plugin Reed Rules 1.2.0 could not finish the check. This is not because of your input. Your draft is kept.',
    },
    {
      locale: Locale.German,
      names: germanNames,
      finish: 'Abschliessen',
      sentence:
        'Das Regel-Plugin Schilfregeln 1.2.0 konnte die Prüfung nicht abschliessen. Es liegt nicht an deinen Eingaben. Dein Entwurf bleibt erhalten.',
    },
  ])('says in $locale that the plugin stopped on the server and keeps the draft', async (expected) => {
    const characters = ready();
    const { user } = setUp(workflow, characters, {
      locale: expected.locale,
      host: { validateStep: noIssues },
      answers: { [finishing]: abortedPluginAnswer },
    });

    const alert = await finishAs(user, expected.finish, expected.names);

    expect(alert).toHaveTextContent(expected.sentence);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Aria');
    expect(characters[0]!.draft).not.toBeNull();
  });

  it('says the same when the plugin stops in the browser', async () => {
    const abort = new PluginError(PluginErrorKind.Timeout, 'dnd-2024', 'validateStep', 'exceeded', [], failedPlugin);
    const { user, calls } = setUp(workflow, ready(), { host: { validateStep: () => Promise.reject(abort) } });

    const alert = await finishAs(user, 'Finish');

    expect(alert).toHaveTextContent('The rule plugin Reed Rules 1.2.0 could not finish the check.');
    expect(alert).toHaveTextContent('Your draft is kept.');
    expect(alert).not.toHaveTextContent(technical);
    expect(calls.map(({ name }) => name)).not.toContain('completeCharacterWorkflow');
  });

  it('does not promise a kept draft when the plugin stops in the browser and saving fails', async () => {
    const abort = new PluginError(PluginErrorKind.Timeout, 'dnd-2024', 'validateStep', 'exceeded', [], failedPlugin);
    const { user } = setUp(workflow, ready(), {
      host: { validateStep: () => Promise.reject(abort) },
      answers: { useSaveCharacterDraftMutation: unexpectedAnswer },
    });

    const alert = await finishAs(user, 'Finish');

    expect(alert).toHaveTextContent('The rule plugin Reed Rules 1.2.0 could not finish the check.');
    expect(alert).not.toHaveTextContent('Your draft is kept.');
  });

  it('keeps its own text when a draft cannot be saved for an unknown reason', async () => {
    const { user } = setUp(workflow, [characterFixture()], {
      answers: { useSaveCharacterDraftMutation: unexpectedAnswer },
    });

    await user.click(await screen.findByRole('radio', { name: /Wizard/ }));

    expect(
      await screen.findByText('Could not save. Your input is kept and saved with the next change.', undefined, {
        timeout: autosaveDelay * 4,
      }),
    ).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(technical);
  });

  it('shows the refusal of a draft that comes without data', async () => {
    const { user } = setUp(workflow, [characterFixture()], {
      answers: { useSaveCharacterDraftMutation: failedAnswer('This draft is outdated.', { code: 'INVALID' }) },
    });

    await user.click(await screen.findByRole('radio', { name: /Wizard/ }));

    expect(
      await screen.findByText('This draft is outdated.', undefined, { timeout: autosaveDelay * 4 }),
    ).toBeInTheDocument();
  });

  it('starts at the first step when the plugin no longer has the saved one', async () => {
    setUp(workflow, [characterFixture({ draft: draftAt('gone', fighter) })]);

    expect(await screen.findByRole('heading', { level: 2, name: 'Name' })).toBeInTheDocument();
  });

  it('says when the client needs an update and shows no error', async () => {
    setUp(workflow, [
      characterFixture({ rulePlugin: null, rulePluginNeedsClientUpdate: true, draft: draftAt('class', fighter) }),
    ]);

    expect(await screen.findByRole('alert')).toHaveTextContent('Reload the page to use this rule system');
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
  });

  it('explains a changed rule system and a flow that is gone', async () => {
    const changed = setUp(workflow, [
      characterFixture({ ruleSystem: { __typename: 'RuleSystem', id: 'mausritter', name: 'Mausritter' } }),
    ]);
    expect(await screen.findByText('This character belongs to another rule system')).toBeInTheDocument();
    changed.unmount();

    setUp(workflow, [characterFixture({ draft: draftAt('class', empty, 'gone') })]);
    expect(await screen.findByText('The rule system no longer offers this flow')).toBeInTheDocument();
  });

  it('offers everything when the plugin cannot narrow a step down', async () => {
    const options = vi.fn(() => Promise.reject(new Error('broken')));
    setUp(workflow, [characterFixture()], { host: { options } });

    expect(await screen.findByText('The rule system could not narrow down this step')).toBeInTheDocument();
    expect(await screen.findByRole('radio', { name: /Fighter/ })).toBeInTheDocument();
  });

  it('opens the sheet when nothing is open', async () => {
    const { router } = setUp(workflow, [
      characterFixture({ status: 'ACTIVE', state: JSON.stringify(fighter), draft: null }),
    ]);

    await waitFor(() => expect(router.state.location.pathname).toBe(page));
  });
});

describe('The review of a workflow', () => {
  const chosen: CharacterDraft = {
    ...fighter,
    choices: {
      'dnd-2024:class:fighter#skills': { entries: ['dnd-2024:skill:perception', 'dnd-2024:skill:survival'] },
      'create#alignment': { options: ['neutral-good'] },
    },
    data: { details: { appearance: 'Tall, with a lantern' } },
  };
  const summaryOf = (name: string) => screen.findByRole('region', { name });
  const expectNoSheet = () => {
    for (const role of ['progressbar', 'switch', 'tab', 'spinbutton']) {
      expect(screen.queryByRole(role)).not.toBeInTheDocument();
    }
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Experience Points|Conditions|Death Saving Throws|Heroic Inspiration/i),
    ).not.toBeInTheDocument();
  };

  it('sums up the choices of every step and leads back to them', async () => {
    const { container, user } = setUp(workflow, [characterFixture({ draft: draftAt('review', chosen) })]);

    expect(await summaryOf('Class')).toHaveTextContent('Fighter');
    expect(await summaryOf('Origin: Background')).toHaveTextContent('Nothing chosen');
    await waitFor(async () => expect(await summaryOf('Class')).toHaveTextContent('Perception, Survival'));
    const details = await summaryOf('Details');
    expect(details).toHaveTextContent('Neutral Good');
    expect(details).toHaveTextContent('Tall, with a lantern');
    expectNoSheet();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: 'Change Class' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Class' })).toHaveFocus();
  });

  it('shows the most important values as text', async () => {
    setUp(workflow, [characterFixture({ draft: draftAt('review', chosen) })]);

    const values = await summaryOf('At a glance');
    await waitFor(() => expect(values).toHaveTextContent('Hit Dice1d10'));
    expect(values).toHaveTextContent('Level1');
    expect(values).toHaveTextContent('Hit Points10 (Maximum)');
    expect(values).toHaveTextContent('Armor Class10');
    for (const ability of ['Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma']) {
      expect(values).toHaveTextContent(`${ability}10 (+0)`);
    }
    expect(within(values).queryByRole('button')).not.toBeInTheDocument();
  });

  it('is translated', async () => {
    setUp(workflow, [characterFixture({ draft: draftAt('review', chosen) })], { locale: Locale.German });

    const values = await summaryOf('Auf einen Blick');
    await waitFor(() => expect(values).toHaveTextContent('Trefferwürfel1W10'));
    expect(values).toHaveTextContent('Stufe1');
    expect(await screen.findByRole('button', { name: 'Klasse ändern' })).toHaveTextContent('Ändern');
  });

  it('sums up a level-up with the values of the new level', async () => {
    const state = {
      ...chosen,
      level: 2,
      choices: { ...chosen.choices, 'level-up#hit-points': { options: ['average'] } },
    };
    setUp(workflow, [characterFixture({ ...active, draft: draftAt('review', state, 'level-up') })]);

    const values = await summaryOf('At a glance');
    await waitFor(() => expect(values).toHaveTextContent('Hit Dice2d10'));
    expect(values).toHaveTextContent('Level2');
    expect(values).toHaveTextContent('Hit Points16 (Maximum)');
    expect(await summaryOf('Hit Points')).toHaveTextContent('Average (6)');
    expect(await summaryOf('Features')).toHaveTextContent('What you gain');
    expect(screen.queryByRole('region', { name: 'Origin: Background' })).not.toBeInTheDocument();
    expectNoSheet();
  });

  it('sums up changed choices', async () => {
    setUp(workflow, [characterFixture({ ...active, draft: draftAt('review', chosen, 'change-choices') })]);

    expect(await summaryOf('Class')).toHaveTextContent('Fighter');
    expect(await summaryOf('At a glance')).toBeInTheDocument();
    expectNoSheet();
  });

  it('shows only the choices when the plugin names no values', async () => {
    const bundle: PluginBundle = {
      ...dnd,
      pack: {
        ...dnd.pack,
        workflows: dnd.pack.workflows!.map((flow) => ({
          ...flow,
          steps: flow.steps.map(({ values: _, ...step }) => step),
        })),
      },
    };
    setUp(workflow, [characterFixture({ draft: draftAt('review', chosen) })], { bundle });

    expect(await summaryOf('Class')).toHaveTextContent('Fighter');
    expect(screen.queryByRole('region', { name: 'At a glance' })).not.toBeInTheDocument();
  });

  it('keeps what it knows when the plugin fails', async () => {
    const fail = () => Promise.reject(new Error('broken'));
    setUp(workflow, [characterFixture({ draft: draftAt('review', { ...chosen, data: {} }) })], {
      host: { options: fail, deriveStats: fail },
    });

    const incomplete = 'Not everything here can be shown right now.';
    expect(await summaryOf('Class')).toHaveTextContent('Fighter');
    expect(await summaryOf('Class')).toHaveTextContent(incomplete);
    expect(await summaryOf('Ability Scores')).toHaveTextContent(incomplete);
    // The plugin can ask choices in this step too.
    expect(await summaryOf('Details')).toHaveTextContent(incomplete);
    expect(await summaryOf('Details')).not.toHaveTextContent('Nothing chosen');
    expect(await summaryOf('At a glance')).toHaveTextContent('The values cannot be calculated yet.');
  });
});

describe('the aliases of a character', () => {
  // The sheet of D&D has a place of its own for further names.
  const ready = { ...activeMouse, aliases: ['Ari'] };
  const rules = { bundle: mausritter };

  it('are saved at once and load the links again', async () => {
    const { user, calls, fetchGraphQL, container } = setUp(page, [characterFixture(ready)], rules);
    await screen.findByRole('region', { name: 'Hit protection' });
    const field = await screen.findByRole('textbox', { name: 'Aliases' });
    const loads = () =>
      fetchGraphQL.mock.calls.filter(([{ query }]) => query.includes('query linkIndexProviderCampaignQuery')).length;
    const before = loads();

    await user.type(field, 'Songbird{Enter}');

    await waitFor(() =>
      expect(calls).toEqual([
        { name: 'changeCharacterAliases', input: { id: 'character-1', aliases: ['Ari', 'Songbird'] } },
      ]),
    );
    expect(await screen.findByRole('button', { name: 'Remove Songbird' })).toBeInTheDocument();
    await waitFor(() => expect(loads()).toBeGreaterThan(before));
    await expectNoAxeViolations(container);
  });

  it('come back when saving failed', async () => {
    const { user, fail } = setUp(page, [characterFixture(ready)], rules);
    fail.set('changeCharacterAliases', 'Not possible');

    await screen.findByRole('region', { name: 'Hit protection' });
    await user.click(await screen.findByRole('button', { name: 'Remove Ari' }));

    expect(await screen.findByText('Not possible')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Remove Ari' })).toBeInTheDocument();
  });

  it.each([
    ['the plugin stopped', abortedPluginAnswer, 'The rule plugin Reed Rules 1.2.0 could not finish the check.'],
    ['the server failed', unexpectedAnswer, 'Something went wrong. Check your connection and try again.'],
  ])('say in a toast that %s', async (_, answer, sentence) => {
    const { user } = setUp(page, [characterFixture(ready)], {
      ...rules,
      answers: { useChangeCharacterAliasesMutation: answer },
    });

    await screen.findByRole('region', { name: 'Hit protection' });
    await user.click(await screen.findByRole('button', { name: 'Remove Ari' }));

    expect(await screen.findByText(sentence, { exact: false })).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/No data returned|Unexpected Execution Error/);
  });

  it('are saved one after the other, and only the latest list is sent', async () => {
    const { user, calls, fetchGraphQL } = setUp(page, [characterFixture(ready)], rules);
    const respond = fetchGraphQL.getMockImplementation()!;
    let release = () => {};
    const firstSave = new Promise<void>((resolve) => (release = resolve));
    const isAliasSave = ({ query }: { query: string }) => query.includes('mutation useChangeCharacterAliasesMutation');
    fetchGraphQL.mockImplementation(async (request) => {
      if (isAliasSave(request)) {
        await firstSave;
      }
      return respond(request);
    });
    const requests = () => fetchGraphQL.mock.calls.filter(([request]) => isAliasSave(request));

    await screen.findByRole('region', { name: 'Hit protection' });
    await user.type(await screen.findByRole('textbox', { name: 'Aliases' }), 'Songbird');
    await user.click(screen.getByRole('button', { name: 'Remove Ari' }));
    await user.type(screen.getByRole('textbox', { name: 'Aliases' }), 'Wren{Enter}');

    expect(requests()).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Remove Wren' })).toBeInTheDocument();
    release();

    await waitFor(() =>
      expect(calls.map(({ input }) => input.aliases)).toEqual([
        ['Ari', 'Songbird'],
        ['Songbird', 'Wren'],
      ]),
    );
    expect(await screen.findByRole('button', { name: 'Remove Songbird' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Wren' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove Ari' })).not.toBeInTheDocument();
  });

  it('are not shown to people who cannot edit', async () => {
    setUp(page, [characterFixture({ ...ready, viewerCanEdit: false })], rules);

    await screen.findByRole('region', { name: 'Hit protection' });
    expect(screen.getByRole('heading', { level: 1, name: 'Aria' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Aliases' })).not.toBeInTheDocument();
  });
});

describe('a character of a rule system with a theme', () => {
  it.each([
    ['in a campaign', page],
    ['outside a campaign', '/characters/character-1'],
  ])('shows only the sheet in the theme %s', async (_, path) => {
    const campaign = path === page ? {} : { currentCampaign: null };
    setUp(path, [characterFixture({ state: JSON.stringify(fighter), draft: null, ...campaign })], {
      bundle: themed(dnd),
    });

    const overview = await screen.findByRole('region', { name: 'Overview' });
    expect(surfaceOf(overview)).toBe(testSurface.dark);
    expect(surfaceOf(screen.getByRole('heading', { level: 1 }))).toBe(testSurface.dark);
    expect(scopeOf(screen.getByRole('button', { name: 'Refresh' }))).toBeNull();
    expect(isInAppTheme(screen.getByRole('button', { name: /^Actions for/ }))).toBe(true);
  });

  it('shows a step in the theme and keeps the actions of the app neutral', async () => {
    setUp(workflow, [characterFixture({ draft: draftAt('class') })], { bundle: themed(dnd) });

    const next = await screen.findByRole('button', { name: 'Next' });
    expect(scopeOf(next)).not.toBeNull();
    expect(isInAppTheme(next)).toBe(true);
    expect(surfaceOf(screen.getByRole('heading', { level: 1 }))).toBe(testSurface.dark);
    expect(scopeOf(screen.getByRole('list', { name: 'Steps' }))).toBeNull();
  });
});
