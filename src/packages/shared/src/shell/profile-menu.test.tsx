import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Locale } from '../i18n/locale';
import { createFixtureApi } from '../test/api-fixtures';
import { renderApp } from '../test/render-app';
import { createTestPlatform, testStudioDownloadUrl } from '../test/test-platform';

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

  it('switches the theme, keeps the menu open and saves the choice', async () => {
    const onMutation = vi.fn();
    renderApp({ fetchGraphQL: createFixtureApi({ onMutation }) });
    const user = await openMenu();

    await user.click(await screen.findByRole('menuitemradio', { name: 'Light' }));

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem('dm-tool-theme')).toBe('light');
    expect(screen.getByRole('menuitemradio', { name: 'Light' })).toHaveAttribute('aria-checked', 'true');
    await waitFor(() =>
      expect(onMutation).toHaveBeenCalledWith('useUpdateMyPreferencesMutation', { input: { theme: 'LIGHT' } }),
    );
  });

  it('switches the language in a submenu with the keyboard', async () => {
    const onMutation = vi.fn();
    renderApp({ fetchGraphQL: createFixtureApi({ onMutation }) });
    const user = await openMenu();

    (await screen.findByRole('menuitem', { name: 'Language: English' })).focus();
    await user.keyboard('{ArrowRight}');
    expect(await screen.findByRole('menuitemradio', { name: 'English' })).toHaveAttribute('aria-checked', 'true');
    await waitFor(() => expect(screen.getByRole('menuitemradio', { name: 'Deutsch' })).toHaveFocus());
    await user.keyboard('{Enter}');

    expect(await screen.findByRole('button', { name: 'Profil und Einstellungen' })).toBeInTheDocument();
    expect(window.localStorage.getItem('dm-tool-locale')).toBe('de');
    await waitFor(() =>
      expect(onMutation).toHaveBeenCalledWith('useUpdateMyPreferencesMutation', { input: { locale: 'de' } }),
    );
  });

  it('translates the page and the menu in the moment the language changes', async () => {
    renderApp({ locale: Locale.German });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Profil und Einstellungen' }));
    (await screen.findByRole('menuitem', { name: 'Sprache: Deutsch' })).focus();
    await user.keyboard('{ArrowRight}');

    // Nothing is awaited after the click: a switch that has to fetch the texts first can fail.
    fireEvent.click(await screen.findByRole('menuitemradio', { name: 'English' }));

    expect(screen.getByText('My characters')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');

    await openMenu();
    const menu = await screen.findByRole('menu');
    expect(menu).toHaveTextContent('Settings');
    expect(menu).toHaveTextContent('Theme');
    expect(menu).toHaveTextContent('Language: English');
    expect(menu).toHaveTextContent('Sign out');
  });

  it('offers the Studio also after the hint was dismissed', async () => {
    window.localStorage.setItem('dm-tool-studio-hint-dismissed', 'true');
    renderApp({ platform: { ...createTestPlatform(), studioDownloadUrl: testStudioDownloadUrl } });
    await openMenu();

    expect(await screen.findByRole('menuitem', { name: 'Download Studio for Mac' })).toHaveAttribute(
      'href',
      testStudioDownloadUrl,
    );
  });

  it('dismisses the hint with a download', async () => {
    renderApp({ platform: { ...createTestPlatform(), studioDownloadUrl: testStudioDownloadUrl } });
    const user = await openMenu();

    await user.click(await screen.findByRole('menuitem', { name: 'Download Studio for Mac' }));

    expect(window.localStorage.getItem('dm-tool-studio-hint-dismissed')).toBe('true');
  });

  it('does not offer the Studio where there is no download', async () => {
    renderApp();
    await openMenu();
    await screen.findByRole('menuitem', { name: 'Settings' });

    expect(screen.queryByRole('menuitem', { name: 'Download Studio for Mac' })).not.toBeInTheDocument();
  });
});
