import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { createFixtureApi, type FixtureApiOptions } from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';

const pack = (overrides: Record<string, unknown> = {}) => ({
  __typename: 'ContentPack',
  id: 'pack-core',
  packId: 'dnd-2024-core',
  ruleSystemName: 'D&D 2024',
  version: '1.0.0',
  sourceNames: ['Sample Handbook'],
  entryCount: 5,
  types: [] as { __typename: 'CompendiumType'; type: string; count: number; typeDefinition: string | null }[],
  isFromPlugin: false,
  retiredAt: null as string | null,
  cleanedUpAt: null as string | null,
  ...overrides,
});

const retiredAt = '2026-12-22T09:00:00Z';
const retire = 'useRetireContentPackMutation';
const restore = 'useRestoreContentPackMutation';

function renderPacks(packs = [pack()], options: FixtureApiOptions = {}) {
  const state = {
    packs,
    preview: { entryCount: 3, chapterCount: 1 } as { entryCount: number; chapterCount: number } | Error,
    refusal: null as string | null,
  };
  const onMutation = vi.fn((name: string, variables: Record<string, unknown>) => {
    const field = name === retire ? 'retireContentPack' : 'restoreContentPack';
    if (state.refusal) {
      return {
        [field]: {
          contentPack: null,
          errors: [{ __typename: 'ValidationError', __isError: 'ValidationError', message: state.refusal }],
        },
      };
    }
    state.packs = state.packs.map((candidate) =>
      candidate.id === variables.id ? { ...candidate, retiredAt: name === retire ? retiredAt : null } : candidate,
    );
    const changed = state.packs.find((candidate) => candidate.id === variables.id);
    return { [field]: { contentPack: changed, errors: null } };
  });
  const answer = createFixtureApi({
    isAdministrator: true,
    onQuery: (name) => {
      if (name !== 'retireContentPackDialogQuery') {
        return { contentPacks: state.packs };
      }
      if (state.preview instanceof Error) {
        throw state.preview;
      }
      return { contentPackRetirement: { __typename: 'ContentPackRetirement', ...state.preview } };
    },
    onMutation,
    ...options,
  });
  const app = renderApp({ path: '/admin/packs', fetchGraphQL: answer });

  return { ...app, state, onMutation, user: userEvent.setup() };
}

const openDialog = async (user: ReturnType<typeof userEvent.setup>, name = 'Retire dnd-2024-core') => {
  await user.click(await screen.findByRole('button', { name }));
  return screen.findByRole('alertdialog');
};

const confirmIn = (dialog: HTMLElement) => within(dialog).getByRole('button', { name: 'Retire pack' });

describe('AdminContentPacks', () => {
  it('counts the entries of a pack per type with the names of the plugin, in the order of the server', async () => {
    const charm = { type: 'spell', name: { en: 'Charm' }, plural: { en: 'Charms' }, icon: { path: 'M4 4l16 16' } };
    renderPacks([
      pack({
        entryCount: 1202,
        types: [
          { __typename: 'CompendiumType', type: 'spell', count: 1200, typeDefinition: JSON.stringify(charm) },
          { __typename: 'CompendiumType', type: 'weather-sign', count: 2, typeDefinition: null },
        ],
      }),
      pack({ id: 'pack-empty', packId: 'dnd-2024-empty', entryCount: 0 }),
    ]);

    const row = (await screen.findByText('dnd-2024-core')).closest('tr')!;
    const counts = within(row).getAllByRole('listitem');

    expect(counts.map((item) => item.textContent)).toEqual(['Charms 1,200', 'Weather sign 2']);
    expect(counts[0]!.querySelector('svg path[d="M4 4l16 16"]')).not.toBeNull();
    expect(counts[1]!.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(within(screen.getByText('dnd-2024-empty').closest('tr')!).queryByRole('list')).not.toBeInTheDocument();
  });

  it('lists the packs with their state and offers nothing for a pack of a plugin', async () => {
    const { container } = renderPacks([
      pack(),
      pack({ id: 'pack-srd', packId: 'dnd-2024-srd', sourceNames: ['Reference Document'], isFromPlugin: true }),
      pack({ id: 'pack-old', packId: 'dnd-2024-old', sourceNames: ['Old Handbook'], retiredAt }),
    ]);

    const table = within(await screen.findByRole('table', { name: 'Content packs' }));
    expect(table.getByRole('row', { name: /dnd-2024-core/ })).toHaveTextContent(
      'dnd-2024-coreD&D 20241.0.0Sample Handbook5Active',
    );
    const plugin = table.getByRole('row', { name: /dnd-2024-srd/ });
    expect(plugin).toHaveTextContent('Comes with the plugin');
    expect(within(plugin).queryByRole('button')).not.toBeInTheDocument();
    const retired = table.getByRole('row', { name: /dnd-2024-old/ });
    expect(retired).toHaveTextContent('Retired');
    expect(within(retired).getByRole('button', { name: 'Restore dnd-2024-old' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Content packs' })).toHaveAttribute('href', '/admin/packs');
    await expectNoAxeViolations(container);
  });

  it('finds two packs with equal sources and version by their id', async () => {
    renderPacks([pack(), pack({ id: 'pack-second', packId: 'dnd-2024-phb' })]);

    expect(await screen.findByRole('button', { name: 'Retire dnd-2024-core' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retire dnd-2024-phb' })).toBeInTheDocument();
  });

  it('says when there is no pack', async () => {
    renderPacks([]);

    expect(await screen.findByText('No content packs')).toBeInTheDocument();
  });

  it('names what disappears, and cancelling changes nothing', async () => {
    const { user, onMutation, state, baseElement } = renderPacks();

    const dialog = await openDialog(user);
    expect(dialog).toHaveAccessibleName('Retire dnd-2024-core?');
    expect(dialog).toHaveTextContent('licenses and unlocks stay');
    expect(
      await within(dialog).findByText('3 entries disappear from the compendium, because no other pack has them.'),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('1 book chapter loses sections that no other pack has.')).toBeInTheDocument();
    await waitFor(() => expect(confirmIn(dialog)).toBeEnabled());
    await expectNoAxeViolations(baseElement);
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(onMutation).not.toHaveBeenCalled();

    state.preview = { entryCount: 0, chapterCount: 0 };
    const again = await openDialog(user);
    expect(await within(again).findByText('No entry disappears from the compendium.')).toBeInTheDocument();
    expect(within(again).getByText('No book chapter loses sections.')).toBeInTheDocument();
  });

  it('cannot be confirmed before the numbers are there', async () => {
    const packs = [pack()];
    const answer = createFixtureApi({ isAdministrator: true, onQuery: () => ({ contentPacks: packs }) });
    renderApp({
      path: '/admin/packs',
      fetchGraphQL: (request) =>
        request.query.includes('retireContentPackDialogQuery') ? new Promise(() => {}) : answer(request),
    });
    const user = userEvent.setup();

    const dialog = await openDialog(user);

    expect(within(dialog).getByRole('status', { name: 'Counting what disappears' })).toBeInTheDocument();
    expect(confirmIn(dialog)).toBeDisabled();
  });

  it('shows in the dialog that nothing could be counted and tries again', async () => {
    const { user, state } = renderPacks();
    state.preview = new Error('offline');

    const dialog = await openDialog(user);
    expect(await within(dialog).findByText('What disappears could not be counted.')).toBeInTheDocument();
    expect(confirmIn(dialog)).toBeDisabled();

    state.preview = { entryCount: 1, chapterCount: 2 };
    await user.click(within(dialog).getByRole('button', { name: 'Try again' }));

    expect(
      await within(dialog).findByText('1 entry disappears from the compendium, because no other pack has it.'),
    ).toBeInTheDocument();
    await waitFor(() => expect(confirmIn(dialog)).toBeEnabled());
  });

  it('retires a pack and takes it back with undo', async () => {
    const { user, onMutation } = renderPacks();

    const dialog = await openDialog(user);
    await waitFor(() => expect(confirmIn(dialog)).toBeEnabled());
    await user.click(confirmIn(dialog));

    const row = await screen.findByRole('row', { name: /dnd-2024-core.*Retired/ });
    expect(within(row).getByRole('button', { name: 'Restore dnd-2024-core' })).toBeInTheDocument();
    expect(onMutation).toHaveBeenCalledWith(retire, { id: 'pack-core' });
    expect(screen.getByText('Retired dnd-2024-core')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo' }));

    expect(await screen.findByRole('row', { name: /dnd-2024-core.*Active/ })).toBeInTheDocument();
    expect(onMutation).toHaveBeenLastCalledWith(restore, { id: 'pack-core' });
  });

  it('offers no restore once entries of the pack were deleted', async () => {
    renderPacks([pack({ retiredAt, cleanedUpAt: retiredAt })]);

    const row = await screen.findByRole('row', { name: /dnd-2024-core/ });
    expect(row).toHaveTextContent('Entries were deleted. Upload the pack again to use it.');
    expect(within(row).queryByRole('button')).not.toBeInTheDocument();
  });

  it('restores a retired pack at once', async () => {
    const { user, onMutation } = renderPacks([pack({ retiredAt })]);

    await user.click(await screen.findByRole('button', { name: 'Restore dnd-2024-core' }));

    expect(await screen.findByRole('button', { name: 'Retire dnd-2024-core' })).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onMutation).toHaveBeenCalledWith(restore, { id: 'pack-core' });
  });

  it('shows why the server refused', async () => {
    const { user, state } = renderPacks([pack({ retiredAt })]);
    state.refusal = 'This pack is gone.';

    await user.click(await screen.findByRole('button', { name: 'Restore dnd-2024-core' }));

    expect(await screen.findByText('This pack is gone.')).toBeInTheDocument();
  });

  it('is only open to administrators', async () => {
    renderPacks([pack()], { isAdministrator: false });

    expect(await screen.findByText('Only administrators can open this area')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
