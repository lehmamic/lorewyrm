import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations, replaceMarkdownEditorText } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, CharacterPlay, PluginBundle } from '@lorewyrm/plugin-api';

import { Locale } from '../../i18n/locale';
import { PluginError } from '../../rule-engine/plugin-error';
import { PluginErrorKind } from '../../rule-engine/plugin-error-kind';
import type { PluginHost } from '../../rule-engine/plugin-host';
import {
  campaignFixture,
  type CharacterFixture,
  characterFixture,
  characterSecretFixture,
  createFixtureApi,
  memberFixture,
  membershipFixture,
  notificationFixture,
} from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { createSecretMutations } from '../../test/character-secret-api';
import { deferred } from '../../test/deferred';
import { findUndoButton } from '../../test/find-undo-button';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';
import { createUnsavedInputProbe } from '../../test/unsaved-input-probe';

const inCampaign = '/campaigns/campaign-1/characters/character-1';
const ledger = testBundle('salt-ledger');
const tidewardens = testBundle('tidewardens');
const withoutNotes: PluginBundle = {
  ...ledger,
  pack: {
    ...ledger.pack,
    sheet: {
      ...ledger.pack.sheet!,
      sections: ledger.pack.sheet!.sections.filter(({ id }) => id !== 'scribblings'),
    },
  },
};

const oath = characterSecretFixture();
const debt = characterSecretFixture({ id: 'secret-2', title: 'The debt', text: 'Three crowns.' });
const map = characterSecretFixture({ id: 'secret-3', title: 'The map', text: null });
const shared = (secret = oath) => ({ ...secret, isReleased: true });
const forGameMaster = (secret = oath) => ({ ...shared(secret), viewerIsAuthor: false, viewerCanRelease: false });

const unfinished = {
  __typename: 'WorkflowDraft' as const,
  workflowId: 'creation',
  stepId: 'name',
  state: JSON.stringify({ systemId: 'salt-ledger', level: 1, values: {}, choices: {}, entries: [] }),
  kept: null,
  previousLevel: null,
};
const gameMaster = { viewerIsOwner: false, viewerCanEdit: true };
const fellowPlayer = { viewerIsOwner: false, viewerCanEdit: false };

type Options = {
  secrets?: CharacterFixture['secrets'];
  play?: CharacterPlay;
  character?: Partial<CharacterFixture>;
  path?: string;
  search?: string;
  campaign?: Parameters<typeof campaignFixture>[0];
  host?: Partial<PluginHost>;
  bundle?: PluginBundle;
  isOffline?: boolean;
  reply?: Promise<void>;
  locale?: Locale;
};

function setUp({
  secrets = [],
  play = {},
  character = {},
  path = inCampaign,
  search = '?tab=jottings',
  campaign,
  host,
  bundle = ledger,
  isOffline = false,
  reply,
  locale,
}: Options = {}) {
  const { id: systemId } = bundle.manifest;
  const hero: CharacterDraft = { systemId, level: 1, values: {}, choices: {}, entries: [] };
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
      secrets,
      ...character,
    }),
  ];
  const { onMutation, callsOf } = createSecretMutations(
    characters,
    createCharacterMutations(characters, hero, rulePlugin).onMutation,
  );
  const { probe, hasUnsavedInput } = createUnsavedInputProbe();
  const app = renderApp({
    shellExtension: probe,
    path: `${path}${search}`,
    locale,
    createPluginHost: () =>
      createTestPluginHost({
        deriveStats: () => Promise.resolve({ values: { grit: 2 } }),
        describeRolls: () => Promise.resolve([]),
        ...host,
      }),
    fetchGraphQL: createFixtureApi({
      campaigns: [campaignFixture({ ruleSystem, rulePlugin, characters, ...campaign })],
      notifications: [
        notificationFixture({
          kind: 'SECRET_RELEASED',
          character: {
            __typename: 'NotificationCharacter',
            characterId: 'character-1',
            name: 'Aria',
            isDeleted: false,
          },
        }),
      ],
      onQuery: (name) => {
        if (isOffline && name === 'usePluginSourceQuery') {
          throw new Error('offline');
        }
        return {};
      },
      onMutation: async (name, variables) => {
        await reply;
        return onMutation(name, variables);
      },
    }),
  });
  return { ...app, user: userEvent.setup(), characters, callsOf, hasUnsavedInput };
}

const group = () => screen.findByRole('region', { name: 'Secrets' });
const queryGroup = () => screen.queryByRole('region', { name: 'Secrets' });
const button = (name: string) => screen.queryByRole('button', { name });
const findButton = (name: string) => screen.findByRole('button', { name });
const title = () => screen.findByRole('textbox', { name: 'Title' });
const text = () => screen.findByRole('textbox', { name: 'Text' });
const save = () => screen.getByRole('button', { name: 'Save' });
const filters = () => screen.queryAllByRole('radio').map(({ textContent }) => textContent);
const names = async () =>
  within(await group())
    .queryAllByRole('heading', { level: 3 })
    .map(({ textContent }) => textContent);

describe('Who sees the secrets of a character', () => {
  it('shows them to their author as the last group with a filter of its own', async () => {
    const { user, router, container } = setUp({
      secrets: [oath, shared(debt)],
      play: { noteGroups: { 'old-allies': 'Mira' } },
    });

    expect(within(await group()).getByText('drowned').tagName).toBe('STRONG');
    const groups = within(screen.getByRole('tabpanel')).getAllByRole('heading', { level: 2 });
    expect(groups.at(-1)).toHaveTextContent('Secrets');
    expect(filters()).toEqual([
      'All',
      'Loose leaves',
      'Debtors',
      'Salt routes',
      'Omens',
      'Earlier group: old-allies',
      'Secrets',
    ]);
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('radio', { name: 'Secrets' }));

    expect(router.state.location.search).toBe('?tab=jottings&section=_secrets');
    expect(screen.queryByRole('region', { name: 'Omens' })).not.toBeInTheDocument();
    expect(await group()).toBeInTheDocument();
  });

  it('says in each row who reads it and offers the author to change that', async () => {
    setUp({ secrets: [oath, shared(debt)] });

    const [first, second] = within(await group()).getAllByRole('listitem');
    expect(within(first!).getByText('Only you see this')).toBeInTheDocument();
    expect(within(first!).getByRole('button', { name: 'Share with the game master' })).toHaveAccessibleDescription(
      'The oath',
    );
    expect(within(second!).getByText('Shared with the game master')).toBeInTheDocument();
    expect(within(second!).getByRole('button', { name: 'Stop sharing' })).toHaveAccessibleDescription('The debt');
    expect(within(second!).getByRole('button', { name: 'Change The debt' })).toBeInTheDocument();
    expect(within(second!).getByRole('button', { name: 'Delete The debt' })).toBeInTheDocument();
  });

  it('offers no sharing for a character without a campaign', async () => {
    setUp({
      secrets: [{ ...oath, viewerCanRelease: false }],
      character: { currentCampaign: null },
      path: '/characters/character-1',
    });

    expect(within(await group()).getByText('Only you see this')).toBeInTheDocument();
    expect(button('Share with the game master')).not.toBeInTheDocument();
  });

  it('lets a game master only read what was shared, also in a tab without any note', async () => {
    const { container } = setUp({
      secrets: [forGameMaster()],
      character: { ...gameMaster, status: 'RETIRED' },
    });

    const secrets = await group();
    expect(within(secrets).getByRole('heading', { level: 3, name: 'The oath' })).toBeInTheDocument();
    expect(within(secrets).getByText('Shared with you')).toBeInTheDocument();
    expect(within(secrets).queryAllByRole('button')).toEqual([]);
    expect(filters()).toEqual([]);
    await expectNoAxeViolations(container);
  });

  it('gives a game master nothing that hints at a private secret', async () => {
    setUp({ character: gameMaster, search: '?tab=jottings&section=_secrets' });

    expect(await screen.findByRole('region', { name: 'Omens' })).toBeInTheDocument();
    expect(filters()).toEqual(['All', 'Loose leaves', 'Debtors', 'Salt routes', 'Omens']);
    expect(queryGroup()).not.toBeInTheDocument();
    expect(button('Add secret')).not.toBeInTheDocument();
    expect(screen.queryByText(/secret/i)).not.toBeInTheDocument();
  });

  it('gives a fellow player neither the group nor the tab', async () => {
    setUp({ character: fellowPlayer, search: '?section=_secrets' });

    expect(await screen.findByRole('tab', { name: 'Accounts' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Jottings' })).not.toBeInTheDocument();
    expect(screen.queryByText(/secret/i)).not.toBeInTheDocument();
  });

  it('is in German', async () => {
    setUp({ secrets: [oath, shared(debt)], locale: Locale.German });

    const secrets = await screen.findByRole('region', { name: 'Geheimnisse' });
    expect(within(secrets).getByText('Nur du siehst das')).toBeInTheDocument();
    expect(within(secrets).getByText('Für die Spielleitung freigegeben')).toBeInTheDocument();
    expect(within(secrets).getByRole('button', { name: 'Für Spielleitung freigeben' })).toBeInTheDocument();
    expect(within(secrets).getByRole('button', { name: 'Freigabe zurücknehmen' })).toBeInTheDocument();
    expect(within(secrets).getByRole('button', { name: 'Geheimnis hinzufügen' })).toBeInTheDocument();
  });
});

describe('The place of the secrets', () => {
  it('stands beside a single notes field, both with a filter', async () => {
    setUp({ bundle: tidewardens, search: '?tab=journal', secrets: [oath] });

    expect(await names()).toEqual(['The oath']);
    expect(filters()).toEqual(['All', 'Logbook', 'Secrets']);
    expect(
      within(screen.getByRole('region', { name: 'Logbook' })).getByRole('button', { name: 'Add notes' }),
    ).toBeVisible();
  });

  it('stands under the sheet when no tab holds notes', async () => {
    const { user } = setUp({ bundle: withoutNotes, search: '', secrets: [oath] });

    const secrets = await group();
    expect(screen.getByRole('tabpanel').compareDocumentPosition(secrets)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.queryByRole('radio', { name: 'Secrets' })).not.toBeInTheDocument();
    await user.click(within(secrets).getByRole('button', { name: 'Add secret' }));
    expect(await title()).toHaveFocus();
  });

  describe.each<{ state: string; options: Options; hint: string | RegExp }>([
    {
      state: 'a rule system that needs a newer app',
      options: { character: { rulePlugin: null, rulePluginNeedsClientUpdate: true } },
      hint: /^Reload the page to use this rule system/,
    },
    {
      state: 'a plugin that needs another API',
      options: {
        host: {
          load: () => Promise.reject(new PluginError(PluginErrorKind.UnsupportedApi, 'salt-ledger', 'load', 'API 9.0')),
        },
      },
      hint: /^Reload the page to use this rule system/,
    },
    {
      state: 'a rule system without a plugin',
      options: { character: { rulePlugin: null } },
      hint: 'This rule system has no plugin',
    },
    {
      state: 'a rule system that does not start',
      options: { host: { load: () => Promise.reject(new Error('broken')) } },
      hint: 'The rule system could not be loaded',
    },
    {
      state: 'a rule system that cannot be fetched',
      options: { isOffline: true },
      hint: 'The rule system could not be loaded',
    },
    {
      state: 'a character without any value',
      options: { character: { status: 'DRAFT', state: null, draft: null } },
      hint: 'In creation',
    },
    {
      state: 'a character that is not finished',
      options: { character: { status: 'DRAFT', state: null, draft: unfinished } },
      hint: 'This character is not finished yet',
    },
  ])('with $state', ({ options, hint }) => {
    beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => undefined));
    afterEach(() => void vi.restoreAllMocks());

    it('stands on the page for the author, but not on paper', async () => {
      const { user } = setUp({ secrets: [oath], search: '', ...options });

      expect(await names()).toEqual(['The oath']);
      expect(screen.getAllByText(hint)[0]).toBeInTheDocument();
      await user.click(button('Add secret')!);
      await user.type(await title(), 'The heir');

      act(() => void window.dispatchEvent(new Event('beforeprint')));

      expect(queryGroup()).not.toBeInTheDocument();
      expect(screen.queryByText(/oath|drowned/)).not.toBeInTheDocument();

      act(() => void window.dispatchEvent(new Event('afterprint')));

      expect(await title()).toHaveValue('The heir');
    });

    it('shows a game master only what was shared', async () => {
      const character = { ...options.character, ...gameMaster };
      const { unmount } = setUp({ search: '', ...options, character });
      expect((await screen.findAllByText(hint))[0]).toBeInTheDocument();
      expect(screen.queryByText(/secret/i)).not.toBeInTheDocument();
      unmount();

      setUp({ secrets: [forGameMaster()], search: '', ...options, character });
      expect(await names()).toEqual(['The oath']);
      expect(within(await group()).queryAllByRole('button')).toEqual([]);
    });
  });

  it('opens its tab from an address without one, and leaves it for the first tab', async () => {
    const { user, router } = setUp({ secrets: [oath], search: '?section=_secrets' });

    expect(await names()).toEqual(['The oath']);
    expect(screen.getByRole('radio', { name: 'Secrets' })).toBeChecked();
    const [first] = screen.getAllByRole('tab');
    expect(first).toHaveAttribute('aria-selected', 'false');

    await user.click(first!);

    expect(screen.getAllByRole('tab')[0]).toHaveAttribute('aria-selected', 'true');
    expect(queryGroup()).not.toBeInTheDocument();
    expect(router.state.location.search).toContain('tab=');
  });

  it('is never on paper, and an open text is still there afterwards', async () => {
    const { user } = setUp({ secrets: [oath], play: { notes: 'Owes Vex' } });
    await user.click(await findButton('Change The oath'));
    await user.type(await title(), '!');

    act(() => void window.dispatchEvent(new Event('beforeprint')));

    expect(screen.getByText('Owes Vex')).toBeInTheDocument();
    expect(queryGroup()).not.toBeInTheDocument();
    expect(screen.queryByText(/oath|drowned/)).not.toBeInTheDocument();

    act(() => void window.dispatchEvent(new Event('afterprint')));

    expect(await title()).toHaveValue('The oath!');
  });
});

describe('Writing a secret', () => {
  it('adds one, private, and returns the focus to the button', async () => {
    const { user, callsOf } = setUp();

    await user.click(await findButton('Add secret'));
    expect(await title()).toHaveFocus();
    const form = screen.getByRole('form', { name: 'New secret' });
    expect(within(form).getByText('Only you see this')).toBeInTheDocument();
    expect(save()).toBeDisabled();
    await user.type(await title(), 'The heir');
    await replaceMarkdownEditorText(await text(), 'I am the **heir**.');
    await user.click(save());

    expect(await screen.findByRole('heading', { level: 3, name: 'The heir' })).toBeInTheDocument();
    expect(screen.getByText('heir').tagName).toBe('STRONG');
    await waitFor(async () => expect(await findButton('Add secret')).toHaveFocus());
    expect(callsOf('CreateCharacterSecret')).toEqual([
      { characterId: 'character-1', title: 'The heir', text: 'I am the **heir**.' },
    ]);
  });

  it('calls one without a title "Untitled"', async () => {
    const { user } = setUp();

    await user.click(await findButton('Add secret'));
    await replaceMarkdownEditorText(await text(), 'I am the heir.');
    await user.click(save());

    expect(await screen.findByRole('heading', { level: 3, name: 'Untitled' })).toBeInTheDocument();
  });

  it('changes one in place and returns the focus to its pencil', async () => {
    const { user, callsOf } = setUp({ secrets: [oath, shared(debt)] });

    await user.click(await findButton('Change The debt'));
    expect(within(screen.getByRole('form')).getByText('Shared with the game master')).toBeInTheDocument();
    await user.clear(await title());
    await user.type(await title(), 'The old debt{Enter}');

    await waitFor(async () => expect(await findButton('Change The old debt')).toHaveFocus());
    expect(await names()).toEqual(['The oath', 'The old debt']);
    expect(callsOf('ChangeCharacterSecret')).toEqual([
      { id: 'secret-2', title: 'The old debt', text: 'Three crowns.' },
    ]);
  });

  it('keeps what was there after cancel, and sends nothing for an unchanged text', async () => {
    const { user, callsOf } = setUp({ secrets: [oath] });

    await user.click(await findButton('Change The oath'));
    await user.type(await title(), ' of salt');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(async () => expect(await findButton('Change The oath')).toHaveFocus());

    await user.click(await findButton('Change The oath'));
    await user.click(save());
    await waitFor(async () => expect(await findButton('Change The oath')).toHaveFocus());
    expect(callsOf('ChangeCharacterSecret')).toEqual([]);
  });

  it('says by how much title and text are too long', async () => {
    const { user } = setUp();

    await user.click(await findButton('Add secret'));
    await user.click(await title());
    await user.paste('x'.repeat(121));
    expect(await screen.findByText('1 character too long')).toBeInTheDocument();
    expect(save()).toBeDisabled();

    await user.clear(await title());
    await replaceMarkdownEditorText(await text(), 'x'.repeat(20_002));
    expect(await screen.findByText('2 characters too long')).toBeInTheDocument();
    expect(save()).toBeDisabled();
  });

  it('keeps an open text across the tab and the filter, and announces it as unsaved', async () => {
    const { user, hasUnsavedInput } = setUp({ secrets: [oath] });

    await user.click(await findButton('Add secret'));
    expect(hasUnsavedInput()).toBe(false);
    await user.type(await title(), 'The heir');
    expect(hasUnsavedInput()).toBe(true);
    await user.click(screen.getByRole('tab', { name: 'Accounts' }));
    expect(screen.queryByRole('textbox', { name: 'Title' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Jottings' }));
    await user.click(screen.getByRole('radio', { name: 'Omens' }));
    await user.click(screen.getByRole('radio', { name: 'Secrets' }));

    expect(await title()).toHaveValue('The heir');
    expect(hasUnsavedInput()).toBe(true);
  });

  it('drops the new one when the character goes to another player and nobody can see it any more', async () => {
    const { user, hasUnsavedInput } = setUp({
      character: { viewerCanChangeOwner: true },
      campaign: {
        membership: membershipFixture('Campaign', {
          members: [
            memberFixture(),
            memberFixture({ userId: 'user-2', displayName: 'Ada', role: 'PLAYER', isViewer: false }),
          ],
        }),
      },
    });
    await user.click(await findButton('Add secret'));
    await user.type(await title(), 'The heir');
    expect(hasUnsavedInput()).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Actions for Aria' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Change player…' }));
    await user.click(await screen.findByRole('combobox', { name: 'Player' }));
    await user.click(await screen.findByRole('option', { name: 'Ada' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(queryGroup()).not.toBeInTheDocument());
    expect(hasUnsavedInput()).toBe(false);
  });

  it('starts from the command bar in another tab, which never names a secret', async () => {
    const { user, router } = setUp({ secrets: [oath], search: '?tab=accounts&section=scribblings.omens' });

    await screen.findByRole('tab', { name: 'Jottings' });
    await user.keyboard('{Control>}{Shift>}P{/Shift}{/Control}');
    const bar = await screen.findByRole('dialog', { name: 'Command bar' });
    await user.keyboard('secret');
    await user.click(await within(bar).findByRole('option', { name: /Add secret/ }));

    await waitFor(async () => expect(await title()).toHaveFocus());
    expect(router.state.location.search).toBe('?tab=jottings');

    await user.keyboard('{Control>}{Shift>}P{/Shift}{/Control}');
    const again = await screen.findByRole('dialog', { name: 'Command bar' });
    await user.keyboard('oath');
    await waitFor(() => expect(within(again).queryByRole('option', { name: /Add secret/ })).not.toBeInTheDocument());
    expect(within(again).queryByRole('option', { name: /oath/ })).not.toBeInTheDocument();
  });
});

describe('Deleting a secret', () => {
  it('deletes at once, keeps the focus in the group and brings it back to its place', async () => {
    const { user } = setUp({ secrets: [oath, debt, map] });

    await user.click(await findButton('Delete The debt'));

    await waitFor(async () => expect(await names()).toEqual(['The oath', 'The map']));
    await waitFor(async () => expect(await group()).toContainElement(document.activeElement as HTMLElement));
    const toast = (await screen.findByText('Deleted the secret')).closest('li')!;
    expect(toast).not.toHaveTextContent('The debt');

    await user.click(await findUndoButton(toast));

    await waitFor(async () => expect(await names()).toEqual(['The oath', 'The debt', 'The map']));
  });

  it('moves the focus to the button to add after the last one', async () => {
    const { user } = setUp({ secrets: [oath] });

    await user.click(await findButton('Delete The oath'));

    await waitFor(async () => expect(await findButton('Add secret')).toHaveFocus());
    expect(await names()).toEqual([]);
  });
});

describe('Sharing a secret', () => {
  it('shares and takes it back with the same button, which keeps the focus', async () => {
    const { user, callsOf } = setUp({ secrets: [oath] });

    await user.click(await findButton('Share with the game master'));
    const stop = await findButton('Stop sharing');
    expect(stop).toHaveFocus();
    expect(screen.getByText('Shared with the game master')).toBeInTheDocument();
    await user.click(stop);

    expect(await screen.findByText('Only you see this')).toBeInTheDocument();
    expect(callsOf('SetCharacterSecretRelease')).toEqual([
      { id: 'secret-1', isReleased: true },
      { id: 'secret-1', isReleased: false },
    ]);
  });

  it('ignores a second click while the first is running', async () => {
    const reply = deferred<void>();
    const { user, callsOf } = setUp({ secrets: [oath], reply: reply.promise });

    const share = await findButton('Share with the game master');
    await user.click(share);
    await user.click(share);
    await act(async () => reply.resolve());

    await findButton('Stop sharing');
    expect(callsOf('SetCharacterSecretRelease')).toHaveLength(1);
  });

  it('shows a secret as private again once the character left the campaign', async () => {
    const { user } = setUp({ secrets: [shared()], path: '/characters/character-1' });

    expect(await screen.findByText('Shared with the game master')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Actions for Aria' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Take out of the campaign' }));

    expect(await screen.findByText('Only you see this')).toBeInTheDocument();
    expect(button('Stop sharing')).not.toBeInTheDocument();
    expect(button('Share with the game master')).not.toBeInTheDocument();
  });

  it('shows a game master on the open page what the notification is about', async () => {
    const { user, characters } = setUp({ character: gameMaster });
    await screen.findByRole('region', { name: 'Omens' });
    characters[0] = { ...characters[0]!, secrets: [forGameMaster()] };

    await user.click(await screen.findByRole('button', { name: /^Notifications, / }));
    await user.click(await screen.findByRole('button', { name: /^Hanna shared a secret of Aria with you/ }));

    expect(await names()).toEqual(['The oath']);
    expect(screen.getByRole('radio', { name: 'Secrets' })).toBeChecked();
  });
});
