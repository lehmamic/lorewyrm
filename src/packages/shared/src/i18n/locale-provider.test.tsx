import { Trans as TransById } from '@lingui/react';
import { Trans } from '@lingui/react/macro';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PlatformProvider } from '../platform/platform-context';
import { createTestPlatform } from '../test/test-platform';
import { detectLocale, Locale, localeStorageKey } from './locale';
import { LocaleProvider, useLocale } from './locale-provider';

function renderWithPlatform(ui: ReactElement) {
  return render(<PlatformProvider platform={createTestPlatform()}>{ui}</PlatformProvider>);
}

function Example() {
  const { setLocale } = useLocale();

  return (
    <>
      <p>
        <Trans>Settings</Trans>
      </p>
      <p>
        <TransById id="app.only" message="App source text" />
      </p>
      <button type="button" onClick={() => setLocale(Locale.German)}>
        de
      </button>
    </>
  );
}

describe('detectLocale', () => {
  it.each([
    [['de-CH', 'en'], Locale.German],
    [['en-US', 'de'], Locale.English],
    [['fr-FR', 'de-DE'], Locale.German],
    [['fr-FR'], Locale.English],
  ])('picks the first supported language of %j', (languages, expected) => {
    expect(detectLocale(languages)).toBe(expected);
  });
});

describe('LocaleProvider', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('starts with the language of the browser', async () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['de-CH']);

    renderWithPlatform(
      <LocaleProvider>
        <Example />
      </LocaleProvider>,
    );

    expect(await screen.findByText('Einstellungen')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('de');
  });

  it('prefers the stored choice', async () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['de-CH']);
    window.localStorage.setItem(localeStorageKey, Locale.English);

    renderWithPlatform(
      <LocaleProvider>
        <Example />
      </LocaleProvider>,
    );

    expect(await screen.findByText('Settings')).toBeInTheDocument();
  });

  it('switches the language at once and stores it', async () => {
    const user = userEvent.setup();
    renderWithPlatform(
      <LocaleProvider initial={Locale.English}>
        <Example />
      </LocaleProvider>,
    );

    await user.click(await screen.findByRole('button', { name: 'de' }));

    expect(await screen.findByText('Einstellungen')).toBeInTheDocument();
    expect(window.localStorage.getItem(localeStorageKey)).toBe(Locale.German);
    expect(document.documentElement.lang).toBe('de');
  });

  it('merges app messages over the shared catalog', async () => {
    const loadMessages = vi.fn(async () => ({}));

    renderWithPlatform(
      <LocaleProvider initial={Locale.German} loadMessages={loadMessages}>
        <Example />
      </LocaleProvider>,
    );

    expect(await screen.findByText('Einstellungen')).toBeInTheDocument();
    expect(loadMessages).toHaveBeenCalledWith(Locale.German);
  });

  it('falls back to the English app catalog when the German one fails to load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const loadMessages = vi.fn(async (locale: Locale) => {
      if (locale === Locale.German) {
        throw new Error('chunk failed');
      }

      return { 'app.only': 'English app text' };
    });

    renderWithPlatform(
      <LocaleProvider initial={Locale.German} loadMessages={loadMessages}>
        <Example />
      </LocaleProvider>,
    );

    expect(await screen.findByText('English app text')).toBeInTheDocument();
    expect(screen.getByText('Einstellungen')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('de');
    expect(console.error).toHaveBeenCalled();
  });

  it('shows the source texts when no app catalog can be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const loadMessages = vi.fn(async () => {
      throw new Error('chunk failed');
    });

    renderWithPlatform(
      <LocaleProvider initial={Locale.German} loadMessages={loadMessages}>
        <Example />
      </LocaleProvider>,
    );

    expect(await screen.findByText('App source text')).toBeInTheDocument();
    expect(screen.getByText('Einstellungen')).toBeInTheDocument();
    expect(loadMessages).toHaveBeenCalledWith(Locale.English);
  });
});
