import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { FetchGraphQL } from '../../relay/create-relay-environment';
import { renderApp } from '../../test/render-app';

describe('AccountSettings', () => {
  it('loads the API version through Relay', async () => {
    const { fetchGraphQL } = renderApp({ path: '/settings/account' });

    expect(await screen.findByText('1.2.3')).toBeInTheDocument();
    expect(fetchGraphQL).toHaveBeenCalledWith({ query: expect.stringContaining('apiVersion'), variables: {} });
  });

  it('shows a fallback when the query fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchGraphQL = vi.fn<FetchGraphQL>(async () => {
      throw new Error('offline');
    });
    renderApp({ path: '/settings/account', fetchGraphQL });

    expect(await screen.findByText('Not available')).toBeInTheDocument();
  });

  it('signs out', async () => {
    const user = userEvent.setup();
    const { signOut } = renderApp({ path: '/settings/account' });

    await user.click(await screen.findByRole('button', { name: 'Sign out' }));

    expect(signOut).toHaveBeenCalledOnce();
  });
});
