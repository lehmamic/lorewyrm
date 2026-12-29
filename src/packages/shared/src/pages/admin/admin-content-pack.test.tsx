import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { Locale } from '../../i18n/locale';
import {
  packFixture as pack,
  renderExtensions,
  restoreMutation,
  retiredAt,
  retireMutation,
  sourceFixture,
} from '../../test/extension-fixtures';
import { findUndoButton } from '../../test/find-undo-button';

const path = '/admin/extensions/packs/dnd-2024-core';

const facts = async () => {
  const section = await screen.findByRole('region', { name: 'dnd-2024-core' });
  return within(section.querySelector('dl')!);
};

describe('AdminContentPack', () => {
  it('shows the facts and links the plugin and the books', async () => {
    const { container } = renderExtensions({ path });

    const shown = await facts();
    expect(shown.getByText('Version').nextSibling).toHaveTextContent('1.0.0');
    expect(shown.getByText('Rule system').nextSibling).toHaveTextContent('D&D 2024');
    expect(shown.getByText('Languages').nextSibling).toHaveTextContent('English, German');
    expect(shown.getByText('Entries').nextSibling).toHaveTextContent('5');
    expect(shown.getByText('Imported').nextSibling).toHaveTextContent('2026');
    expect(shown.getByText('Status').nextSibling).toHaveTextContent('Active');
    expect(shown.getByText('Requires').nextSibling).toHaveTextContent('D&D 2024');
    expect(shown.getByRole('link', { name: 'D&D 2024' })).toHaveAttribute('href', '/admin/extensions/plugins/dnd-2024');
    expect(await screen.findByRole('link', { name: 'Sample Handbook' })).toHaveAttribute(
      'href',
      '/admin/books/dnd-2024%3Asample-book',
    );
    expect(screen.getByRole('link', { name: 'All extensions' })).toHaveAttribute('href', '/admin/extensions');
    await expectNoAxeViolations(container);
  });

  it('counts the entries per type with the names of the plugin, in the order of the server', async () => {
    const charm = { type: 'spell', name: { en: 'Charm' }, plural: { en: 'Charms' }, icon: { path: 'M4 4l16 16' } };
    renderExtensions({
      path,
      packs: [
        pack({
          entryCount: 1202,
          types: [
            { __typename: 'CompendiumType', type: 'spell', count: 1200, typeDefinition: JSON.stringify(charm) },
            { __typename: 'CompendiumType', type: 'weather-sign', count: 2, typeDefinition: null },
          ],
        }),
      ],
    });

    const counts = (await facts()).getAllByRole('listitem');

    expect(counts.map((item) => item.textContent)).toEqual(['Charms 1,200', 'Weather sign 2']);
    expect(counts[0]!.querySelector('svg path[d="M4 4l16 16"]')).not.toBeNull();
    expect(counts[1]!.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('lists no types when the server counts none', async () => {
    renderExtensions({ path });

    expect((await facts()).queryByRole('list')).not.toBeInTheDocument();
  });

  it('says in German what it requires', async () => {
    renderExtensions({ path, locale: Locale.German, preferences: undefined });

    expect(await screen.findByText('Benötigt')).toBeInTheDocument();
  });

  it('warns when the plugin is missing', async () => {
    renderExtensions({ path, plugins: [] });

    const shown = await facts();
    expect(shown.getByText('Requires').nextSibling).toHaveTextContent('Missing plugin: D&D 2024');
    expect(shown.queryByRole('link')).not.toBeInTheDocument();
  });

  it('does not link a book that no active pack has', async () => {
    renderExtensions({
      path,
      packs: [pack({ retiredAt, sources: [sourceFixture('dnd-2024:gone', 'Gone Handbook')] })],
    });

    const row = await screen.findByRole('row', { name: /Gone Handbook/ });
    expect(row).toHaveTextContent('In no active content pack');
    expect(within(row).queryByRole('link')).not.toBeInTheDocument();
  });

  it('retires the pack, takes it back with undo and asks for the books again', async () => {
    const user = userEvent.setup();
    const { onMutation, fetchGraphQL } = renderExtensions({ path });
    const booksAsked = () =>
      vi.mocked(fetchGraphQL).mock.calls.filter(([request]) => request.query.includes('adminContentPackBooksQuery'))
        .length;
    await screen.findByRole('link', { name: 'Sample Handbook' });

    await user.click(screen.getByRole('button', { name: 'Retire dnd-2024-core' }));
    const dialog = await screen.findByRole('alertdialog');
    const confirm = within(dialog).getByRole('button', { name: 'Retire pack' });
    await waitFor(() => expect(confirm).toBeEnabled());
    await user.click(confirm);

    expect(await screen.findByRole('button', { name: 'Restore dnd-2024-core' })).toBeInTheDocument();
    expect((await facts()).getByText('Status').nextSibling).toHaveTextContent('Retired');
    expect(onMutation).toHaveBeenCalledWith(retireMutation, { id: 'pack-core' });
    await waitFor(() => expect(booksAsked()).toBe(2));
    await user.click(await findUndoButton());

    expect(await screen.findByRole('button', { name: 'Retire dnd-2024-core' })).toBeInTheDocument();
    expect(onMutation).toHaveBeenLastCalledWith(restoreMutation, { id: 'pack-core' });
    await waitFor(() => expect(booksAsked()).toBe(3));
  });

  it('offers no action for a pack of a plugin', async () => {
    renderExtensions({ path, packs: [pack({ isFromPlugin: true })] });

    await facts();
    expect(screen.queryByRole('button', { name: /dnd-2024-core/ })).not.toBeInTheDocument();
  });

  it('leads back when the pack is not installed', async () => {
    renderExtensions({ path: '/admin/extensions/packs/nothing' });

    expect(await screen.findByText('This content pack is not installed')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the extensions' })).toHaveAttribute('href', '/admin/extensions');
  });

  it('is only open to administrators', async () => {
    renderExtensions({ path, isAdministrator: false });

    expect(await screen.findByText('Only administrators can open this area')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
