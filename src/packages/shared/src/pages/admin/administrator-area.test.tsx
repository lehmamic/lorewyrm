import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { createFixtureApi } from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';

describe('AdministratorArea', () => {
  it.each(['/admin', '/admin/users', '/settings/books', '/compendium', '/compendium/books'])(
    'explains the missing role on %s and requests no data',
    async (path) => {
      const fetchGraphQL = createFixtureApi();
      const { container } = renderApp({ path, fetchGraphQL });

      expect(await screen.findByText('Only administrators can open this area')).toBeInTheDocument();
      const queries = fetchGraphQL.mock.calls.map(([{ query }]) => query);
      expect(queries.filter((query) => /\b(books|bookOwners|readableBooks|compendiumEntries)\(/.test(query))).toEqual(
        [],
      );
      await expectNoAxeViolations(container);
    },
  );

  it('is in the navigation and the profile menu of administrators', async () => {
    const user = userEvent.setup();
    const { router } = renderApp({ fetchGraphQL: createFixtureApi({ isAdministrator: true }) });

    const areas = await screen.findByRole('navigation', { name: 'Areas' });
    expect(await within(areas).findByRole('link', { name: 'Administration' })).toHaveAttribute('href', '/admin');
    expect(within(areas).getAllByRole('link').at(-1)).toHaveTextContent('Administration');

    await user.click(screen.getByRole('button', { name: 'Profile and settings' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Administration' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/books'));
  });

  it('is hidden from others', async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(await screen.findByRole('button', { name: 'Profile and settings' }));
    expect(await screen.findByRole('menuitem', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Administration' })).not.toBeInTheDocument();
    expect(screen.queryByText('Administration')).not.toBeInTheDocument();
  });

  it('keeps the app when the role cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    renderApp({ path: '/settings/profile', fetchGraphQL: () => Promise.reject(new Error('offline')) });

    expect(await screen.findByRole('heading', { name: 'Profile' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Administration' })).not.toBeInTheDocument();
  });
});
