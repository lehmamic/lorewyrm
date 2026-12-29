import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { Locale, localeStorageKey } from '../i18n/locale';
import { unsavedPreferencesStorageKey } from '../preferences/unsaved-preferences';
import type { AppSession } from '../session/app-session';
import { useSession } from '../session/session-context';
import { testUser } from '../test/render-app';
import { createTestPlatform } from '../test/test-platform';
import { AppRoot } from './app-root';

function session(overrides: Partial<AppSession>): AppSession {
  return { user: null, isLoading: false, signIn: vi.fn(), signOut: vi.fn(), ...overrides };
}

function renderRoot(appSession: AppSession) {
  return (
    <AppRoot
      title="Lorewyrm"
      session={appSession}
      fetchGraphQL={vi.fn()}
      createRouter={vi.fn()}
      platform={createTestPlatform()}
    />
  );
}

describe('AppRoot', () => {
  it('shows a spinner while the session is checked for the first time', async () => {
    window.localStorage.setItem(localeStorageKey, Locale.English);

    render(renderRoot(session({ isLoading: true })));

    expect(await screen.findByRole('status')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign in' })).not.toBeInTheDocument();
  });

  it('keeps the sign-in page with a busy button while signing in', async () => {
    window.localStorage.setItem(localeStorageKey, Locale.English);
    const { rerender } = render(renderRoot(session({ isLoading: false })));
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeEnabled();

    rerender(renderRoot(session({ isLoading: true })));

    const button = screen.getByRole('button', { name: 'Sign in' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toBeDisabled();
  });

  it('says that the server cannot be reached, and stays while it asks again', async () => {
    window.localStorage.setItem(localeStorageKey, Locale.English);
    const retry = vi.fn();
    const { rerender } = render(renderRoot(session({ unreachable: { isOffline: false, retry } })));

    expect(await screen.findByRole('heading', { level: 1, name: 'Lorewyrm cannot be reached' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign in' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledOnce();

    rerender(renderRoot(session({ isLoading: true, unreachable: { isOffline: false, retry } })));

    expect(screen.getByRole('button', { name: 'Try again' })).toHaveAttribute('aria-busy', 'true');
  });

  it('says "Offline" without a connection, also when the browser believes to have one', async () => {
    window.localStorage.setItem(localeStorageKey, Locale.English);
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);

    render(renderRoot(session({ unreachable: { isOffline: true, retry: vi.fn() } })));

    expect(await screen.findByRole('heading', { level: 1, name: 'Offline' })).toBeInTheDocument();
    vi.restoreAllMocks();
  });

  it('signs in with the active language and starts with the theme of the system', async () => {
    window.localStorage.setItem(localeStorageKey, Locale.German);
    const signIn = vi.fn();
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) =>
        ({
          matches: false,
          media: query,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        }) as unknown as MediaQueryList,
    );
    render(renderRoot(session({ signIn })));

    await userEvent.click(await screen.findByRole('button', { name: 'Anmelden' }));

    expect(signIn).toHaveBeenCalledWith(Locale.German);
    expect(document.documentElement.dataset.theme).toBe('light');
    vi.restoreAllMocks();
  });

  it('forgets unsaved preferences on sign-out', async () => {
    window.localStorage.setItem(localeStorageKey, Locale.English);
    window.localStorage.setItem(
      unsavedPreferencesStorageKey,
      JSON.stringify({ user: testUser.email, fields: ['theme'] }),
    );
    const signOut = vi.fn(() => expect(window.localStorage.getItem(unsavedPreferencesStorageKey)).toBeNull());

    function SignOutButton() {
      return <button onClick={useSession().signOut}>Leave</button>;
    }

    render(
      <AppRoot
        title="Lorewyrm"
        session={session({ user: testUser, signOut })}
        fetchGraphQL={vi.fn(() => Promise.reject(new Error('offline')))}
        createRouter={() => createMemoryRouter([{ path: '/', element: <SignOutButton /> }])}
        platform={createTestPlatform()}
      />,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Leave' }));

    expect(signOut).toHaveBeenCalledOnce();
    expect(window.localStorage.getItem(unsavedPreferencesStorageKey)).toBeNull();
  });
});
