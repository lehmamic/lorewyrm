import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { Locale } from '../../i18n/locale';
import { createFixtureApi } from '../../test/api-fixtures';
import {
  packFixture as pack,
  pluginVersionFixture as plugin,
  renderExtensions,
  restoreMutation as restore,
  retiredAt,
  retireMutation as retire,
  sourceFixture,
} from '../../test/extension-fixtures';
import { findUndoButton } from '../../test/find-undo-button';
import { renderApp } from '../../test/render-app';

type Options = Parameters<typeof renderExtensions>[0];

function renderPacks(packs = [pack()], options: Options = {}) {
  return { ...renderExtensions({ packs, ...options }), user: userEvent.setup() };
}

const rowOf = async (name: string) => (await screen.findByRole('link', { name })).closest('tr')!;

const openDialog = async (user: ReturnType<typeof userEvent.setup>, name = 'Retire dnd-2024-core') => {
  await user.click(await screen.findByRole('button', { name }));
  return screen.findByRole('alertdialog');
};

const confirmIn = (dialog: HTMLElement) => within(dialog).getByRole('button', { name: 'Retire pack' });

describe('AdminExtensions', () => {
  it('lists plugins and then packs with their state and offers nothing for a pack of a plugin', async () => {
    const { container } = renderPacks([
      pack(),
      pack({
        id: 'pack-srd',
        packId: 'dnd-2024-srd',
        sources: [sourceFixture('dnd-2024:srd', 'Reference Document')],
        isFromPlugin: true,
      }),
      pack({ id: 'pack-old', packId: 'dnd-2024-old', retiredAt }),
    ]);

    const table = within(await screen.findByRole('table', { name: 'Extensions' }));
    expect(table.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'D&D 2024',
      'dnd-2024-core',
      'D&D 2024',
      'dnd-2024-srd',
      'D&D 2024',
      'dnd-2024-old',
      'D&D 2024',
    ]);
    expect(table.getByRole('row', { name: /dnd-2024-core/ })).toHaveTextContent(
      'dnd-2024-coreContent pack1.0.0ActiveD&D 2024',
    );
    expect(await rowOf('dnd-2024-core')).toContainElement(table.getByRole('button', { name: 'Retire dnd-2024-core' }));
    const fromPlugin = table.getByRole('row', { name: /dnd-2024-srd/ });
    expect(fromPlugin).toHaveTextContent('Comes with the plugin');
    expect(within(fromPlugin).queryByRole('button')).not.toBeInTheDocument();
    const retired = table.getByRole('row', { name: /dnd-2024-old/ });
    expect(retired).toHaveTextContent('Retired');
    expect(within(retired).getByRole('button', { name: 'Restore dnd-2024-old' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Extensions' })).toHaveAttribute('href', '/admin/extensions');
    await expectNoAxeViolations(container);
  });

  it('links every name and requirement to its page', async () => {
    renderPacks([pack({ packId: 'dnd-2024-phb' })]);

    const row = within(await rowOf('dnd-2024-phb'));
    expect(row.getByRole('link', { name: 'dnd-2024-phb' })).toHaveAttribute(
      'href',
      '/admin/extensions/packs/dnd-2024-phb',
    );
    expect(row.getByRole('link', { name: 'D&D 2024' })).toHaveAttribute('href', '/admin/extensions/plugins/dnd-2024');
    const own = screen.getByRole('row', { name: /Rule plugin/ });
    expect(own).toHaveTextContent('D&D 2024Rule plugin1.1.0Active–Requires nothing');
    expect(within(own).getByRole('link')).toHaveAttribute('href', '/admin/extensions/plugins/dnd-2024');
  });

  it('says in German what a pack requires', async () => {
    renderPacks([pack()], { locale: Locale.German, preferences: undefined });

    expect(await screen.findByRole('columnheader', { name: 'Benötigt' })).toBeInTheDocument();
  });

  it('warns instead of linking when the plugin of a pack is not installed', async () => {
    renderPacks([pack({ systemId: 'mausritter', ruleSystemName: 'Mausritter' })]);

    const row = await rowOf('dnd-2024-core');
    expect(row).toHaveTextContent('Missing plugin: Mausritter');
    expect(within(row).getAllByRole('link')).toHaveLength(1);
  });

  it('counts the other installed versions and warns about a plugin that does not apply', async () => {
    renderPacks([], {
      plugins: [
        plugin(),
        plugin({ pluginId: 'dnd-2024@1.0.0', version: '1.0.0', isActive: false }),
        plugin({ pluginId: 'chess@1.0.0-rc.1', systemId: 'chess', ruleSystemName: 'Chess', isActive: false }),
      ],
    });

    expect(await rowOf('D&D 2024')).toHaveTextContent('1.1.0+1 more versionActive');
    const chess = await rowOf('Chess');
    expect(chess).toHaveTextContent('Prerelease, not used');
    expect(chess).not.toHaveTextContent('more version');
  });

  it('says why a second version is still there', async () => {
    renderPacks([], {
      plugins: [
        plugin(),
        plugin({ version: '1.0.0', isActive: false, superseded: 'KEPT_FOR_STUDIO', keptForStudio: '0.10.0' }),
      ],
    });

    expect(await rowOf('D&D 2024')).toHaveTextContent('+1 more versionKept for Studio 0.10.0');
  });

  it('filters by type and keeps the choice in the URL', async () => {
    const { user, router } = renderPacks();
    await rowOf('dnd-2024-core');

    await user.click(screen.getByRole('radio', { name: 'Plugins' }));
    expect(router.state.location.search).toBe('?kind=plugins');
    expect(screen.queryByRole('link', { name: 'dnd-2024-core' })).not.toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Rule plugin/ })).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Content packs' }));
    expect(router.state.location.search).toBe('?kind=packs');
    expect(screen.queryByRole('row', { name: /Rule plugin/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'dnd-2024-core' })).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'All' }));
    expect(router.state.location.search).toBe('');
  });

  it('restores the filter from the URL and says when it leaves nothing', async () => {
    renderPacks([], { path: '/admin/extensions?kind=packs' });

    expect(await screen.findByText('No content packs')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Content packs' })).toBeChecked();
  });

  it('sends the old address of the content packs to the new page', async () => {
    const { router } = renderPacks([pack()], { path: '/admin/packs' });

    await rowOf('dnd-2024-core');
    expect(router.state.location.pathname).toBe('/admin/extensions');
  });

  it('finds two packs with equal sources and version by their id', async () => {
    renderPacks([pack(), pack({ id: 'pack-second', packId: 'dnd-2024-phb' })]);

    expect(await screen.findByRole('button', { name: 'Retire dnd-2024-core' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retire dnd-2024-phb' })).toBeInTheDocument();
  });

  it('says when there is no extension', async () => {
    renderPacks([], { plugins: [] });

    expect(await screen.findByText('No extensions')).toBeInTheDocument();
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
    const answer = createFixtureApi({
      isAdministrator: true,
      onQuery: () => ({ contentPacks: packs, rulePluginVersions: [] }),
    });
    renderApp({
      path: '/admin/extensions',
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
    await user.click(await findUndoButton());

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
