import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { Locale } from '../../i18n/locale';
import {
  type CharacterFixture,
  characterFixture,
  characterImagesFixture,
  createFixtureApi,
} from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { renderApp } from '../../test/render-app';

const aria = (overrides: Partial<CharacterFixture> = {}) =>
  characterFixture({
    name: 'Aria Thorn',
    status: 'ACTIVE',
    currentCampaign: null,
    assignments: [],
    images: characterImagesFixture('avatar-1'),
    ...overrides,
  });

type SetUp = { character?: CharacterFixture; failing?: string; locale?: Locale };

function setUp({ character = aria(), failing, locale }: SetUp = {}) {
  const characters = [character];
  const mutations = createCharacterMutations(characters, { systemId: 'dnd-2024', level: 1 } as never, null);
  const app = renderApp({
    path: '/characters/character-1',
    locale,
    fetchGraphQL: createFixtureApi({
      characters,
      onMutation: (name, variables) => {
        const answer = mutations.onMutation?.(name, variables);
        if (name === failing) {
          throw new Error('offline');
        }
        return answer;
      },
    }),
  });

  return { ...app, user: userEvent.setup(), calls: mutations.calls };
}

async function openDialog(user: ReturnType<typeof userEvent.setup>, name = 'Aria Thorn') {
  await user.click(await screen.findByRole('button', { name: `Actions for ${name}` }));
  await user.click(await screen.findByRole('menuitem', { name: 'Name, avatar and cover…' }));

  return screen.findByRole('dialog', { name: 'Name, avatar and cover' });
}

const field = (dialog: HTMLElement) => within(dialog).getByRole('textbox', { name: 'Character name' });
const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

describe('name of a character in the dialog for avatar and cover', () => {
  it('saves only the trimmed name with Enter and shows it everywhere on the page', async () => {
    const { user, calls } = setUp();
    const dialog = await openDialog(user);
    await expectNoAxeViolations(dialog);

    await user.clear(field(dialog));
    await user.type(field(dialog), '  Bo Reed {Enter}');

    await closed();
    expect(calls).toEqual([{ name: 'changeCharacterName', input: { id: 'character-1', name: 'Bo Reed' } }]);
    expect(await screen.findByRole('heading', { level: 1, name: 'Bo Reed' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Actions for Bo Reed' })).toBeInTheDocument();
    expect(screen.queryByText('Aria Thorn')).not.toBeInTheDocument();
  });

  it('saves only the pictures when the name stays', async () => {
    const { user, calls } = setUp();
    const dialog = await openDialog(user);

    await user.click(within(dialog).getByRole('button', { name: 'Remove avatar' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await closed();
    expect(calls.map(({ name }) => name)).toEqual(['changeCharacterImages']);
  });

  it('saves the name before the pictures', async () => {
    const { user, calls } = setUp();
    const dialog = await openDialog(user);

    await user.type(field(dialog), ' II');
    await user.click(within(dialog).getByRole('button', { name: 'Remove avatar' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await closed();
    expect(calls.map(({ name }) => name)).toEqual(['changeCharacterName', 'changeCharacterImages']);
  });

  it('only closes when nothing changed', async () => {
    const { user, calls } = setUp();
    const dialog = await openDialog(user);

    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await closed();
    expect(calls).toEqual([]);
  });

  it('refuses to clear the name, says why at the field and saves nothing', async () => {
    const { user, calls } = setUp();
    const dialog = await openDialog(user);

    await user.clear(field(dialog));
    await user.type(field(dialog), '   ');
    await user.click(within(dialog).getByRole('button', { name: 'Remove avatar' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(field(dialog)).toHaveAccessibleDescription('Give the character a name.');
    expect(field(dialog)).toBeInvalid();
    expect(field(dialog)).toHaveFocus();
    expect(field(dialog)).toHaveAttribute('maxlength', '120');
    expect(calls).toEqual([]);
    await expectNoAxeViolations(dialog);

    await user.type(field(dialog), 'B');
    expect(field(dialog)).toBeValid();
  });

  it('gives a character in creation without a name pictures without asking for one', async () => {
    const { user, calls } = setUp({ character: aria({ name: null, status: 'DRAFT' }) });
    const dialog = await openDialog(user, 'Unnamed character');
    expect(field(dialog)).toHaveValue('');

    await user.click(within(dialog).getByRole('button', { name: 'Remove avatar' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await closed();
    expect(calls.map(({ name }) => name)).toEqual(['changeCharacterImages']);
  });

  it('stays open when the pictures fail and does not send the name again', async () => {
    const { user, calls } = setUp({ failing: 'useChangeCharacterImagesMutation' });
    const dialog = await openDialog(user);
    await user.type(field(dialog), ' II');
    await user.click(within(dialog).getByRole('button', { name: 'Remove avatar' }));
    const save = within(dialog).getByRole('button', { name: 'Save' });

    await user.click(save);
    await waitFor(() => expect(calls).toHaveLength(2));
    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);

    await waitFor(() => expect(calls).toHaveLength(3));
    expect(calls.map(({ name }) => name)).toEqual([
      'changeCharacterName',
      'changeCharacterImages',
      'changeCharacterImages',
    ]);
    expect(screen.getByRole('dialog', { name: 'Name, avatar and cover' })).toBeInTheDocument();
    expect(field(dialog)).toHaveValue('Aria Thorn II');
  });

  it('speaks German', async () => {
    const { user } = setUp({ locale: Locale.German });
    await user.click(await screen.findByRole('button', { name: 'Name, Avatar und Cover bearbeiten' }));
    const dialog = await screen.findByRole('dialog', { name: 'Name, Avatar und Cover' });

    await user.clear(within(dialog).getByRole('textbox', { name: 'Name des Charakters' }));
    await user.click(within(dialog).getByRole('button', { name: 'Speichern' }));

    expect(within(dialog).getByRole('textbox')).toHaveAccessibleDescription(/Namen/);
  });
});
