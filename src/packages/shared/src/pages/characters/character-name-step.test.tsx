import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, PluginBundle } from '@lorewyrm/plugin-api';

import { Locale } from '../../i18n/locale';
import {
  campaignFixture,
  type CharacterFixture,
  characterFixture,
  createFixtureApi,
  memberFixture,
  membershipFixture,
  ownerFixture,
  workflowDraftFixture,
} from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../../test/test-plugin-host';

const list = '/campaigns/campaign-1/characters';
const workflow = `${list}/character-1/workflow`;
const dnd = testBundleWithPackEntries('dnd-2024');
const empty: CharacterDraft = {
  systemId: 'dnd-2024',
  level: 1,
  values: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  choices: {},
  entries: [],
};
const fighter: CharacterDraft = { ...empty, entries: [{ id: 'dnd-2024:class:fighter' }] };
const nameLabel = 'What is your character called?';
const playerLabel = 'Who plays this character?';
const ownerDelay = 100;
const shellLabel = 'Save as empty shell';

const members = membershipFixture('Campaign', {
  members: [memberFixture(), memberFixture({ userId: 'user-2', displayName: 'Ada', role: 'PLAYER', isViewer: false })],
});
const asGameMaster = { owner: null, viewerIsOwner: false, viewerCanChangeOwner: true };

function draftAt(stepId: string, state: CharacterDraft = empty) {
  return workflowDraftFixture({ workflowId: 'create', stepId, state: JSON.stringify(state) });
}

type Options = { bundle?: PluginBundle; locale?: Locale };

function setUp(character: Partial<CharacterFixture>, { bundle = dnd, locale }: Options = {}) {
  const rulePlugin = rulePluginFixture(bundle);
  const characters = [characterFixture({ rulePlugin, draft: draftAt('app.name'), ...character })];
  const { onMutation, calls, fail } = createCharacterMutations(characters, empty, rulePlugin);
  const answer = createFixtureApi({
    campaigns: [campaignFixture({ rulePlugin, characters, membership: members })],
    characters,
    onMutation,
  });
  const app = renderApp({
    path: workflow,
    locale,
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: async (...request: Parameters<typeof answer>) => {
      if (JSON.stringify(request).includes('changeCharacterOwner')) {
        await new Promise((resolve) => setTimeout(resolve, ownerDelay));
      }
      return answer(...request);
    },
  });

  return { ...app, user: userEvent.setup(), calls, fail, names: () => calls.map(({ name }) => name) };
}

const nameField = () => screen.findByRole('textbox', { name: nameLabel });
const steps = () => within(screen.getByRole('list', { name: 'Steps' }));

describe('The first step of a creation', () => {
  it('asks for the name and offers a picture that may wait', async () => {
    const { container, user, calls } = setUp({});

    expect(await screen.findByRole('heading', { level: 2, name: 'Name' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Unnamed character' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('group', { name: 'Picture' })).toHaveTextContent('Optional. You can add it later.');
    expect(screen.getByRole('button', { name: 'Choose avatar and cover' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change name and picture' })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.type(await nameField(), 'Aria');

    expect(screen.getByRole('heading', { level: 1, name: 'Aria' })).toBeInTheDocument();
    await waitFor(() => expect(calls.at(-1)?.input).toMatchObject({ stepId: 'app.name', name: 'Aria' }), {
      timeout: 3000,
    });
  });

  it('shows the name and what is chosen in every step, and leads back with the pen', async () => {
    const sheet = { ...dnd.pack.sheet!, header: undefined };
    const bundle = { ...dnd, pack: { ...dnd.pack, sheet } };
    const { user } = setUp({ name: 'Aria', draft: draftAt('class') }, { bundle });

    const chosen = await screen.findByRole('region', { name: 'Chosen so far' });
    expect(screen.getByRole('heading', { level: 1, name: 'Aria' })).toBeInTheDocument();
    expect(chosen).toHaveTextContent('Nothing chosen yet');
    await user.click(await screen.findByRole('radio', { name: 'Wizard' }));
    await waitFor(() => expect(chosen).toHaveTextContent('Wizard'));

    await user.click(screen.getByRole('button', { name: 'Change name and picture' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Name' })).toHaveFocus();
    expect(await nameField()).toHaveValue('Aria');
  });

  it('takes the line of the head from the plugin when it names one', async () => {
    const bundle: PluginBundle = {
      ...dnd,
      pack: {
        ...dnd.pack,
        sheet: {
          ...dnd.pack.sheet!,
          header: { ...dnd.pack.sheet!.header, identity: 'who' },
          sections: [
            ...dnd.pack.sheet!.sections,
            {
              id: 'who',
              label: { en: 'Who you are' },
              fields: [{ id: 'class', widget: 'entries', bind: 'entries:class' }],
            },
          ],
        },
      },
    };
    setUp({ draft: draftAt('background', fighter) }, { bundle });

    expect(await screen.findByRole('region', { name: 'Who you are' })).toHaveTextContent('Fighter');
  });

  it('marks an older draft without a name at its first step and opens it where it stopped', async () => {
    setUp({ draft: draftAt('background', fighter) });

    expect(await screen.findByRole('heading', { level: 2, name: 'Origin: Background' })).toBeInTheDocument();
    expect(steps().getByRole('button', { name: /Name.*1 open/ })).toBeInTheDocument();
  });

  it('is translated', async () => {
    setUp(asGameMaster, { locale: Locale.German });

    expect(await screen.findByRole('textbox', { name: 'Wie heisst dein Charakter?' })).toBeInTheDocument();
    expect(await screen.findByRole('combobox', { name: 'Wer spielt diesen Charakter?' })).toHaveTextContent(
      'Noch niemand',
    );
    expect(screen.getByRole('button', { name: 'Als leere Hülle speichern' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Speichern und schliessen' })).toBeInTheDocument();
  });

  it('changes the pictures after the name is saved, without a second name field', async () => {
    const { user, names } = setUp({});

    await user.type(await nameField(), 'Aria');
    await user.click(screen.getByRole('button', { name: 'Choose avatar and cover' }));

    const dialog = await screen.findByRole('dialog', { name: 'Avatar and cover' });
    expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
    expect(names()).toEqual(['saveCharacterDraft']);

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Choose avatar and cover' })).toHaveFocus());
  });
});

describe('Save and close', () => {
  it('saves what is typed and goes back to the list', async () => {
    const { user, router, calls } = setUp({});

    await user.type(await nameField(), 'Aria');
    await user.click(screen.getByRole('button', { name: 'Save and close' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(list));
    expect(calls[0]!.input).toMatchObject({ name: 'Aria' });
    expect(await screen.findByText('The draft of Aria is saved.')).toBeInTheDocument();
  });

  it('works without a name, in a later step', async () => {
    const { user, router } = setUp({ draft: draftAt('class') });

    await user.click(await screen.findByRole('button', { name: 'Save and close' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(list));
    expect(await screen.findByText('The draft is saved.')).toBeInTheDocument();
  });

  it('keeps the step the pen was used in', async () => {
    const { user, router, calls } = setUp({ name: 'Aria', draft: draftAt('background', fighter) });

    await user.click(await screen.findByRole('button', { name: 'Change name and picture' }));
    await user.type(await nameField(), ' Reed');
    await user.click(screen.getByRole('button', { name: 'Save and close' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(list));
    expect(calls.at(-1)!.input).toMatchObject({ stepId: 'background', name: 'Aria Reed' });
  });

  it('stays while the last change is not saved', async () => {
    const { user, router, fail } = setUp({});
    fail.set('saveCharacterDraft', 'No connection.');

    await user.type(await nameField(), 'Aria');
    await user.click(screen.getByRole('button', { name: 'Save and close' }));

    expect(await screen.findByText('This could not be saved')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(workflow);
    expect(await nameField()).toHaveValue('Aria');
  });

  it('goes back to the NPC, whose character has no player to choose', async () => {
    const { user, router } = setUp({ ...asGameMaster, name: 'Vex', npcArticleId: 'article-1' });

    expect(await nameField()).toHaveValue('Vex');
    expect(screen.queryByRole('combobox', { name: playerLabel })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: shellLabel })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save and close' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-1/npcs/article-1'));
  });
});

describe('An empty shell of a game master', () => {
  it('needs a name', async () => {
    const { user, router, names } = setUp(asGameMaster);

    await user.click(await screen.findByRole('button', { name: shellLabel }));

    const name = await nameField();
    expect(name).toHaveFocus();
    expect(name).toBeInvalid();
    expect(name).toHaveAccessibleDescription(/Give the character a name\./);
    expect(router.state.location.pathname).toBe(workflow);
    expect(names()).toEqual([]);
  });

  it('gives the player after the name is saved and closes', async () => {
    const { container, user, router, calls, names } = setUp(asGameMaster);

    await user.type(await nameField(), 'Brina');
    await user.click(await screen.findByRole('combobox', { name: playerLabel }));
    await user.click(await screen.findByRole('option', { name: 'Ada' }));

    await waitFor(() => expect(names()).toEqual(['saveCharacterDraft', 'changeCharacterOwner']));
    expect(calls[1]!.input).toEqual({ id: 'character-1', ownerId: 'user-2' });
    await waitFor(() => expect(screen.getByRole('combobox', { name: playerLabel })).toHaveTextContent('Ada'));
    expect(screen.getByRole('combobox', { name: playerLabel })).toHaveFocus();
    await expectNoAxeViolations(container);
    await user.dblClick(screen.getByRole('button', { name: shellLabel }));

    await waitFor(() => expect(router.state.location.pathname).toBe(list));
    expect(await screen.findAllByText('The draft of Brina is saved.')).toHaveLength(1);
  });

  it('shows the stored player again when the change fails', async () => {
    const { user, fail } = setUp({ ...asGameMaster, owner: ownerFixture('owner-1', 'Game Master') });
    fail.set('changeCharacterOwner', 'Not a member.');

    await user.click(await screen.findByRole('combobox', { name: playerLabel }));
    await user.click(await screen.findByRole('option', { name: 'Ada' }));

    expect(await screen.findByText('Not a member.')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: playerLabel })).not.toHaveTextContent('Ada');
  });

  it('is no longer offered once something is chosen', async () => {
    setUp({ ...asGameMaster, draft: draftAt('app.name', fighter) });

    expect(await screen.findByRole('combobox', { name: playerLabel })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: shellLabel })).not.toBeInTheDocument();
  });

  it('is not offered to a player', async () => {
    setUp({});

    expect(await nameField()).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: playerLabel })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: shellLabel })).not.toBeInTheDocument();
  });
});

describe('A level-up', () => {
  it('has no name step and keeps its own title', async () => {
    setUp({
      name: 'Aria',
      status: 'ACTIVE',
      state: JSON.stringify(fighter),
      draft: workflowDraftFixture({
        workflowId: 'level-up',
        stepId: 'review',
        state: JSON.stringify({ ...fighter, level: 2 }),
      }),
    });

    expect(await screen.findByRole('heading', { level: 2, name: 'Review' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: /^level up$/i })).toBeInTheDocument();
    expect(steps().queryByText('Name')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save and close' })).not.toBeInTheDocument();
  });
});
