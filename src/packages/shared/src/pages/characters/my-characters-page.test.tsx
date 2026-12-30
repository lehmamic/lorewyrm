import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { Locale } from '../../i18n/locale';
import { type CharacterFixture, characterFixture, createFixtureApi } from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';

const empty = { systemId: 'dnd-2024', level: 1, values: {}, choices: {}, entries: [] };

function setUp(
  characters: CharacterFixture[],
  { path = '/characters', locale }: { path?: string; locale?: Locale } = {},
) {
  const { onMutation, calls } = createCharacterMutations(characters, empty, rulePluginFixture(testBundle('dnd-2024')));
  const app = renderApp({
    path,
    locale,
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({ characters, onMutation }),
  });

  return { ...app, calls, user: userEvent.setup() };
}

describe('MyCharactersPage', () => {
  it('shows characters of all rule systems, split into current and former ones', async () => {
    const { container } = setUp([
      characterFixture(),
      characterFixture({
        id: 'character-2',
        name: 'Pip',
        status: 'ACTIVE',
        draft: null,
        currentCampaign: null,
        ruleSystem: { __typename: 'RuleSystem', id: 'mausritter', name: 'Mausritter' },
      }),
      characterFixture({ id: 'character-3', name: 'Bram', status: 'DEAD', draft: null }),
      characterFixture({ id: 'character-4', name: 'Cleo', status: 'RETIRED', draft: null }),
    ]);

    const [draft, active] = within(await screen.findByRole('list', { name: 'Current characters' })).getAllByRole(
      'listitem',
    );
    expect(draft).toHaveTextContent('In creation');
    expect(draft).toHaveTextContent('D&D 2024 · The Sunken Crown');
    expect(active).toHaveTextContent('Mausritter · No campaign');
    expect(within(active!).getByRole('link', { name: 'Pip' })).toHaveAttribute('href', '/characters/character-2');
    const former = within(screen.getByRole('list', { name: 'Former characters' })).getAllByRole('listitem');
    expect(former.map((card) => card.textContent)).toEqual([
      expect.stringContaining('Dead'),
      expect.stringContaining('Retired'),
    ]);
    expect(screen.getByRole('link', { name: 'My characters' })).toHaveAttribute('aria-current', 'page');
    await expectNoAxeViolations(container);
  });

  it('creates a character after the rule system is chosen', async () => {
    const { user, calls, router } = setUp([]);

    await user.click(await screen.findByRole('button', { name: 'Create character' }));
    const dialog = await screen.findByRole('dialog', { name: 'New character' });
    expect(await within(dialog).findByRole('combobox', { name: 'Rule system' })).toHaveTextContent('D&D 2024');
    await user.click(within(dialog).getByRole('button', { name: 'Create character' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/characters/character-1/workflow'));
    expect(await screen.findByRole('heading', { level: 2, name: 'Class' })).toBeInTheDocument();
    expect(calls[0]).toEqual({ name: 'startOwnCharacter', input: { ruleSystemId: 'dnd-2024', startLevel: 1 } });
  });

  it.each(['/characters', '/characters?new=1'])(
    'goes back to the list from a character created on %s',
    async (path) => {
      const { user, router } = setUp([], { path });
      if (path === '/characters') {
        await user.click(await screen.findByRole('button', { name: 'Create character' }));
      }
      const dialog = await screen.findByRole('dialog', { name: 'New character' });
      await user.click(await within(dialog).findByRole('button', { name: 'Create character' }));
      await waitFor(() => expect(router.state.location.pathname).toBe('/characters/character-1/workflow'));

      await act(() => router.navigate(-1));

      expect(await screen.findByRole('heading', { level: 1, name: 'My characters' })).toBeInTheDocument();
      expect(router.state.location).toMatchObject({ pathname: '/characters', search: '' });
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    },
  );

  it('opens the dialog from a link and closes it again', async () => {
    const { user, router } = setUp([], { path: '/characters?new=1' });

    const dialog = await screen.findByRole('dialog', { name: 'New character' });
    await user.click(await within(dialog).findByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.search).toBe('');
  });

  it('is translated to German', async () => {
    setUp([characterFixture({ name: 'Bram', status: 'DEAD', draft: null })], { locale: Locale.German });

    expect(await screen.findByRole('heading', { level: 1, name: 'Meine Charaktere' })).toBeInTheDocument();
    expect(screen.getByText('Tot')).toBeInTheDocument();
  });
});
