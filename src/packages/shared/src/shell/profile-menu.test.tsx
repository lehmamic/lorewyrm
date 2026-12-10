import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { renderApp } from '../test/render-app';

async function openMenu() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Profile and settings' }));
  return user;
}

describe('ProfileMenu', () => {
  it('shows name and email', async () => {
    renderApp();
    await openMenu();

    const menu = await screen.findByRole('menu');
    expect(menu).toHaveTextContent('Mira Stone');
    expect(menu).toHaveTextContent('mira@example.com');
  });

  it('opens the settings', async () => {
    const { router } = renderApp();
    const user = await openMenu();

    await user.click(await screen.findByRole('menuitem', { name: 'Settings' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/settings/profile');
  });

  it('signs out', async () => {
    const { signOut } = renderApp();
    const user = await openMenu();

    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));

    expect(signOut).toHaveBeenCalledOnce();
  });

  it('switches the theme', async () => {
    renderApp();
    const user = await openMenu();

    await user.click(await screen.findByRole('menuitemradio', { name: 'Light' }));

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem('dm-tool-theme')).toBe('light');
  });
});
