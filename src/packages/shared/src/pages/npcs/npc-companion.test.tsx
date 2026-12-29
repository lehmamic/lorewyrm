import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import {
  articleFixture,
  campaignFixture,
  type CharacterFixture,
  characterFixture,
  createFixtureApi,
  type FixtureApiOptions,
  memberFixture,
  membershipFixture,
  noVitalsFixture,
  ownerFixture,
  worldFixture,
} from '../../test/api-fixtures';
import { findUndoButton } from '../../test/find-undo-button';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';

const articlePage = '/campaigns/campaign-1/npcs/vex';
const characterPage = '/campaigns/campaign-1/characters/character-1';
const characterList = '/campaigns/campaign-1/characters';
const requestedAt = '2026-12-01T09:00:00Z';

const asNpc = {
  owner: null,
  viewerIsOwner: false,
  npcArticleId: 'vex',
  isCompanion: false,
  companionArticleId: null,
  npcReturnRequestedAt: null,
  viewerCanMakeNpc: false,
};
const asCompanion = {
  ...asNpc,
  npcArticleId: null,
  isCompanion: true,
  companionArticleId: 'vex',
  viewerCanMakeNpc: true,
};
const ofAda = { ...asCompanion, owner: ownerFixture('user-2', 'Ada') };

type SetUp = {
  path?: string;
  character?: Partial<CharacterFixture> | null;
  viewerCanEdit?: boolean;
  statblock?: Record<string, unknown>;
};

function setUp({ path = articlePage, character: overrides = asNpc, viewerCanEdit = true, statblock }: SetUp = {}) {
  const rulePlugin = rulePluginFixture(testBundle('dnd-2024'));
  const characters =
    overrides === null
      ? []
      : [
          characterFixture({
            name: 'Vex',
            status: 'ACTIVE',
            draft: null,
            rulePlugin,
            state: JSON.stringify({ systemId: 'dnd-2024', level: 5, values: {}, choices: {}, entries: [] }),
            ...overrides,
          }),
        ];
  const calls: { name: string; input: Record<string, unknown> }[] = [];
  const article = articleFixture({ id: 'vex', name: 'Captain Vex', category: 'PERSON', isCampaignArticle: true });
  const read = () => {
    const [character] = characters;
    return Object.assign(article, {
      viewerCanEdit,
      companion: character?.isCompanion ? character : null,
      npc: {
        __typename: 'NpcDetails',
        appearance: 'A scar across the cheek.',
        background: null,
        motivation: null,
        relationships: null,
        rumours: null,
        secret: viewerCanEdit ? 'Works for the crown.' : null,
        vitals: viewerCanEdit ? noVitalsFixture() : null,
        loot: viewerCanEdit ? [] : null,
        statblock:
          viewerCanEdit && (character || statblock)
            ? {
                __typename: 'NpcStatblock',
                entryId: null,
                statblockId: null,
                characterId: character?.id ?? null,
                choices: [],
                character: character ?? null,
                ...statblock,
              }
            : null,
      },
    });
  };
  const onMutation: FixtureApiOptions['onMutation'] = (operation, variables) => {
    const name = operation.replace(/^use|Mutation$/g, '').replace(/^./, (first) => first.toLowerCase());
    const input = variables.input as Record<string, unknown>;
    calls.push({ name, input });
    const player = characters[0]?.owner;
    const next: Partial<CharacterFixture> = {
      addNpcToGroup: input.ownerId ? ofAda : asCompanion,
      returnCharacterToNpc: player ? { npcReturnRequestedAt: requestedAt } : asNpc,
      withdrawNpcReturn: { npcReturnRequestedAt: null },
      answerNpcReturn: input.agrees ? asNpc : { npcReturnRequestedAt: null },
    }[name]!;
    characters[0] = { ...characters[0]!, ...next };
    read();
    const isGone = name === 'answerNpcReturn' && input.agrees;
    const changed = characters[0];
    if (isGone) {
      characters.length = 0;
    }
    return { [name]: { character: isGone ? null : changed, errors: null } };
  };
  read();
  const app = renderApp({
    path,
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({
      campaigns: [
        campaignFixture({
          rulePlugin,
          characters,
          viewerCanEdit,
          membership: membershipFixture('Campaign', {
            members: [memberFixture(), memberFixture({ userId: 'user-2', displayName: 'Ada', role: 'PLAYER' })],
          }),
        }),
      ],
      worlds: [worldFixture()],
      articles: [article],
      onMutation,
    }),
  });
  return { ...app, user: userEvent.setup(), calls };
}

const group = () => screen.findByRole('heading', { name: 'Group' }).then((heading) => heading.parentElement!);

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  const button = await screen.findByRole('button', { name: 'Add to the group…' });
  await waitFor(() => expect(screen.queryByRole('status', { name: /^Loading/ })).not.toBeInTheDocument());
  await user.click(button);
  return screen.findByRole('dialog', { name: 'Add Captain Vex to the group' });
}

describe('an NPC that joins the group', () => {
  it('joins without a player, links the character and returns with undo', async () => {
    const { user, calls, container } = setUp();
    const dialog = await openDialog(user);
    expect(await within(dialog).findByRole('combobox', { name: 'Player' })).toHaveTextContent('Nobody yet');
    await expectNoAxeViolations(dialog);
    await user.click(within(dialog).getByRole('button', { name: 'Add to the group' }));

    expect(await within(await group()).findByRole('link', { name: 'Vex' })).toHaveAttribute('href', characterPage);
    expect(within(await group()).getByText('Accompanies the group')).toBeInTheDocument();
    await waitFor(() => expect(document.activeElement).toHaveTextContent('Vex'));
    expect(screen.queryByRole('button', { name: 'Change the stat block' })).not.toBeInTheDocument();
    expect(screen.getByText('A scar across the cheek.')).toBeInTheDocument();
    await expectNoAxeViolations(container);

    const toast = (await screen.findByText('Captain Vex now accompanies the group')).closest('li')!;
    await user.click(await findUndoButton(toast));

    expect(await screen.findByRole('button', { name: 'Add to the group…' })).toBeInTheDocument();
    expect(calls).toEqual([
      { name: 'addNpcToGroup', input: { articleId: 'vex', ownerId: null } },
      { name: 'returnCharacterToNpc', input: { id: 'character-1' } },
    ]);
  });

  it('goes to a player without an undo, because only the player gives it back', async () => {
    const { user, calls } = setUp();
    const dialog = await openDialog(user);
    await user.click(await within(dialog).findByRole('combobox', { name: 'Player' }));
    await user.click(await screen.findByRole('option', { name: 'Ada' }));
    expect(within(dialog).getByText(/only when the player agrees/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Add to the group' }));

    expect(await screen.findByText('Accompanies the group, played by Ada')).toBeInTheDocument();
    const toast = (await screen.findByText('Captain Vex now accompanies the group')).closest('li')!;
    expect(within(toast).queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Make an NPC again' }));

    expect(await screen.findByText('Waiting for Ada to agree')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Withdraw the request' }));
    expect(await screen.findByRole('button', { name: 'Make an NPC again' })).toBeInTheDocument();
    expect(calls.map(({ name }) => name)).toEqual(['addNpcToGroup', 'returnCharacterToNpc', 'withdrawNpcReturn']);
  });

  it('offers to create a character when there is only a stat block', async () => {
    const { user } = setUp({ character: null, statblock: { statblockId: 'statblock-1' } });
    const dialog = await openDialog(user);

    expect(await within(dialog).findByText('This NPC has no character yet')).toBeInTheDocument();
    expect(within(dialog).getByText(/takes the place of the stat block/)).toBeInTheDocument();
    expect(await within(dialog).findByRole('button', { name: 'Create character sheet' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Add to the group' })).not.toBeInTheDocument();
  });

  it('asks to finish a draft first', async () => {
    const { user } = setUp({ character: { ...asNpc, status: 'DRAFT', state: null } });
    const dialog = await openDialog(user);

    expect(await within(dialog).findByRole('link', { name: 'Continue' })).toHaveAttribute(
      'href',
      `${characterPage}/workflow`,
    );
  });

  it('shows a player the link to their character and nothing to change', async () => {
    setUp({ character: { ...ofAda, viewerIsOwner: true, viewerCanMakeNpc: false }, viewerCanEdit: false });

    expect(await within(await group()).findByRole('link', { name: 'Vex' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Make an NPC again' })).not.toBeInTheDocument();
  });

  it('shows a player nothing about the group without a character', async () => {
    setUp({ viewerCanEdit: false });

    expect(await screen.findByText('A scar across the cheek.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Group' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add to the group…' })).not.toBeInTheDocument();
  });
});

describe('a character that was an NPC', () => {
  it('becomes one again from the menu of its page', async () => {
    const { user, calls } = setUp({ path: characterPage, character: asCompanion });

    await screen.findByRole('region', { name: 'Overview' });
    await user.click(screen.getByRole('button', { name: 'Actions for Vex' }));
    expect(await screen.findByRole('menuitem', { name: 'Open the article' })).toHaveAttribute('href', articlePage);
    expect(screen.queryByRole('menuitem', { name: 'Take out of the campaign' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: 'Make an NPC again' }));

    expect(await screen.findByRole('link', { name: 'Back to the NPC' })).toHaveAttribute('href', articlePage);
    const toast = (await screen.findByText('Vex is an NPC again')).closest('li')!;
    await user.click(await findUndoButton(toast));
    expect(await screen.findByText('Accompanies the group')).toBeInTheDocument();
    expect(calls[1]).toEqual({ name: 'addNpcToGroup', input: { articleId: 'vex', ownerId: null } });
  });

  it.each([
    ['Agree', true, characterList],
    ['Keep the character', false, characterPage],
  ])('lets the player answer with "%s"', async (answer, agrees, path) => {
    const { user, calls, router } = setUp({
      path: characterPage,
      character: { ...ofAda, viewerIsOwner: true, viewerCanMakeNpc: false, npcReturnRequestedAt: requestedAt },
      viewerCanEdit: false,
    });

    const title = 'The game master wants to play Vex as an NPC again';
    expect(await screen.findByText(title)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: answer }));

    await waitFor(() => expect(screen.queryByText(title)).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe(path);
    expect(calls).toEqual([{ name: 'answerNpcReturn', input: { id: 'character-1', agrees } }]);
  });

  it('marks an open request in the list', async () => {
    setUp({ path: characterList, character: { ...ofAda, npcReturnRequestedAt: requestedAt } });

    expect(await screen.findByText('Asked back as an NPC')).toBeInTheDocument();
  });
});
