import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Locale, localeStorageKey } from '../i18n/locale';
import type { AppSession } from '../session/app-session';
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
});
