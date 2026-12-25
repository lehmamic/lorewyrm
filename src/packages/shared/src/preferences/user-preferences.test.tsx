import { act, render, screen, waitFor } from '@testing-library/react';
import { RelayEnvironmentProvider } from 'react-relay';
import type { GraphQLResponse } from 'relay-runtime';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { dismissToast, PaperFormat, Theme, toast } from '@lorewyrm/design-system';

import { Locale, localeStorageKey } from '../i18n/locale';
import { MeasurementSystem } from '../measures/measurement-system';
import { createRelayEnvironment } from '../relay/create-relay-environment';
import { deferred } from '../test/deferred';
import { Providers } from '../test/render-app';
import { SyncUserPreferences } from './sync-user-preferences';
import { unsavedPreferencesStorageKey } from './unsaved-preferences';
import { type UserPreferences, useUserPreferences } from './user-preferences-context';
import { UserPreferencesProvider } from './user-preferences-provider';

vi.mock('@lorewyrm/design-system', async (importOriginal) => {
  const original = await importOriginal<typeof import('@lorewyrm/design-system')>();
  return { ...original, toast: vi.fn(original.toast) };
});

const themeStorageKey = 'dm-tool-theme';
const measurementSystemKey = 'dm-tool-measurement-system';
const paperFormatKey = 'dm-tool-paper-format';
const studioHintKey = 'dm-tool-studio-hint-dismissed';
const saved = (
  theme: string | null,
  locale: string | null,
  studioHintDismissed: boolean | null = null,
  measurementSystem: string | null = null,
  paperFormat: string | null = null,
) => ({
  myPreferences: { __typename: 'UserPreferences', theme, locale, studioHintDismissed, measurementSystem, paperFormat },
});

const succeed = () => Promise.resolve({ updateMyPreferences: { preferences: null, errors: null } });
const fail = (): Promise<unknown> => Promise.reject(new Error('offline'));
const userKey = 'mira@example.com';
const marks = (user: string, ...fields: string[]) => JSON.stringify({ user, fields });
const unsaved = () => window.localStorage.getItem(unsavedPreferencesStorageKey);

async function start({
  load,
  save = succeed,
  cachedTheme = Theme.Dark,
}: {
  load: () => Promise<unknown>;
  save?: () => Promise<unknown>;
  cachedTheme?: Theme;
}) {
  window.localStorage.setItem(themeStorageKey, cachedTheme);
  const saves: unknown[] = [];
  const loaded = vi.fn(load);
  const environment = createRelayEnvironment(async ({ query, variables }) => {
    if (query.startsWith('mutation')) {
      saves.push(variables.input);
      return { data: await save() } as GraphQLResponse;
    }
    return { data: await loaded() } as GraphQLResponse;
  });
  let preferences!: UserPreferences;

  function Probe() {
    const current = useUserPreferences();
    preferences = current;
    return <p>{`${current.theme} ${current.locale}`}</p>;
  }

  const { unmount } = render(
    <Providers locale={Locale.English}>
      <RelayEnvironmentProvider environment={environment}>
        <UserPreferencesProvider userKey={userKey}>
          <SyncUserPreferences />
          <Probe />
        </UserPreferencesProvider>
      </RelayEnvironmentProvider>
    </Providers>,
  );
  await waitFor(() => expect(loaded).toHaveBeenCalledOnce());

  return { saves, loaded, unmount, current: () => preferences };
}

describe('user preferences', () => {
  afterEach(() => {
    vi.mocked(toast).mock.results.forEach(({ value }) => dismissToast(value as string));
    vi.mocked(toast).mockClear();
  });

  it('takes over the saved values, caches them and saves nothing', async () => {
    const { saves, loaded } = await start({ load: () => Promise.resolve(saved('LIGHT', 'de')) });

    expect(await screen.findByText('light de')).toBeInTheDocument();
    expect(window.localStorage.getItem(themeStorageKey)).toBe('light');
    expect(window.localStorage.getItem(localeStorageKey)).toBe('de');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(saves).toEqual([]);
    expect(loaded).toHaveBeenCalledOnce();
  });

  it('saves the local values on the first sign-in', async () => {
    const { saves } = await start({ load: () => Promise.resolve(saved(null, null)) });

    await waitFor(() => expect(saves).toEqual([{ theme: 'DARK', locale: 'en' }]));
    expect(screen.getByText('dark en')).toBeInTheDocument();
  });

  it('saves only the value that is missing', async () => {
    const { saves } = await start({ load: () => Promise.resolve(saved('LIGHT', null)) });

    await waitFor(() => expect(saves).toEqual([{ locale: 'en' }]));
    expect(screen.getByText('light en')).toBeInTheDocument();
  });

  it('ignores values it does not know and does not overwrite them', async () => {
    const { saves } = await start({ load: () => Promise.resolve(saved('LIGHT', 'fr')) });

    expect(await screen.findByText('light en')).toBeInTheDocument();
    expect(saves).toEqual([]);
  });

  it('keeps the local values and saves nothing when loading fails', async () => {
    const { saves } = await start({ load: () => Promise.reject(new Error('offline')) });
    await act(() => Promise.resolve());

    expect(screen.getByText('dark en')).toBeInTheDocument();
    expect(saves).toEqual([]);
  });

  it('prefers a change made while the saved values load', async () => {
    const answer = deferred<unknown>();
    const { saves, current } = await start({ load: () => answer.promise });

    act(() => current().setTheme(Theme.System));
    await act(async () => answer.resolve(saved('LIGHT', 'de')));

    expect(await screen.findByText('system de')).toBeInTheDocument();
    expect(saves).toEqual([{ theme: 'SYSTEM' }]);
  });

  it('saves quick changes in their order', async () => {
    const { saves, current } = await start({ load: () => Promise.resolve(saved('DARK', 'en')) });

    act(() => {
      current().setTheme(Theme.Light);
      current().setTheme(Theme.System);
      current().setLocale(Locale.German);
    });

    expect(await screen.findByText('system de')).toBeInTheDocument();
    await waitFor(() => expect(saves).toEqual([{ theme: 'LIGHT' }, { theme: 'SYSTEM' }, { locale: 'de' }]));
  });

  it('keeps a change that could not be saved and says so', async () => {
    const { current } = await start({
      load: () => Promise.resolve(saved('DARK', 'en')),
      save: () => Promise.reject(new Error('offline')),
    });

    act(() => current().setTheme(Theme.Light));

    expect(await screen.findByText('Not saved to your account')).toBeInTheDocument();
    expect(screen.getByText('light en')).toBeInTheDocument();
    expect(window.localStorage.getItem(themeStorageKey)).toBe('light');
  });

  it('keeps a change that was not saved at the next start and sends it again', async () => {
    const first = await start({ load: () => Promise.resolve(saved('DARK', 'en')), save: fail });
    act(() => first.current().setTheme(Theme.Light));
    await screen.findByText('Not saved to your account');
    first.unmount();

    const { saves } = await start({ load: () => Promise.resolve(saved('DARK', 'de')), cachedTheme: Theme.Light });

    expect(await screen.findByText('light de')).toBeInTheDocument();
    await waitFor(() => expect(saves).toEqual([{ theme: 'LIGHT' }]));
    await waitFor(() => expect(unsaved()).toBeNull());
  });

  it('sends unsaved and missing values together', async () => {
    window.localStorage.setItem(unsavedPreferencesStorageKey, marks(userKey, 'locale'));

    const { saves } = await start({ load: () => Promise.resolve(saved(null, 'de')) });

    await waitFor(() => expect(saves).toEqual([{ theme: 'DARK', locale: 'en' }]));
  });

  it('stays silent and remembers the change when sending it again fails', async () => {
    window.localStorage.setItem(unsavedPreferencesStorageKey, marks(userKey, 'theme'));

    const { saves } = await start({ load: () => Promise.resolve(saved('LIGHT', 'en')), save: fail });
    await waitFor(() => expect(saves).toEqual([{ theme: 'DARK' }]));
    await act(() => new Promise((resolve) => setTimeout(resolve)));

    expect(screen.queryByText('Not saved to your account')).not.toBeInTheDocument();
    expect(unsaved()).toBe(marks(userKey, 'theme'));
  });

  it('takes the saved value at the next start after a change was saved', async () => {
    const first = await start({ load: () => Promise.resolve(saved('DARK', 'en')) });
    act(() => first.current().setTheme(Theme.Light));
    expect(unsaved()).toBe(marks(userKey, 'theme'));
    await waitFor(() => expect(unsaved()).toBeNull());
    first.unmount();

    const { saves } = await start({ load: () => Promise.resolve(saved('SYSTEM', 'en')), cachedTheme: Theme.Light });

    expect(await screen.findByText('system en')).toBeInTheDocument();
    expect(saves).toEqual([]);
  });

  it('remembers a newer change that failed although an older one was saved', async () => {
    const save = vi.fn(fail).mockImplementationOnce(succeed);
    const { saves, current } = await start({ load: () => Promise.resolve(saved('DARK', 'en')), save });

    act(() => {
      current().setTheme(Theme.Light);
      current().setTheme(Theme.System);
    });
    await screen.findByText('Not saved to your account');

    expect(saves).toEqual([{ theme: 'LIGHT' }, { theme: 'SYSTEM' }]);
    expect(unsaved()).toBe(marks(userKey, 'theme'));
  });

  it('sends an unsaved value that changes again while loading only once', async () => {
    window.localStorage.setItem(unsavedPreferencesStorageKey, marks(userKey, 'theme'));
    const answer = deferred<unknown>();
    const { saves, current } = await start({ load: () => answer.promise });

    act(() => current().setTheme(Theme.System));
    await act(async () => answer.resolve(saved('LIGHT', 'en')));
    await waitFor(() => expect(unsaved()).toBeNull());

    expect(screen.getByText('system en')).toBeInTheDocument();
    expect(saves).toEqual([{ theme: 'SYSTEM' }]);
  });

  it('takes the saved values and removes the marks when they belong to another user', async () => {
    window.localStorage.setItem(unsavedPreferencesStorageKey, marks('tarek@example.com', 'theme', 'locale'));

    const { saves } = await start({ load: () => Promise.resolve(saved('LIGHT', 'de')) });

    expect(await screen.findByText('light de')).toBeInTheDocument();
    expect(saves).toEqual([]);
    expect(unsaved()).toBeNull();
  });

  it('replaces the marks of another user with an own change', async () => {
    window.localStorage.setItem(unsavedPreferencesStorageKey, marks('tarek@example.com', 'locale'));
    const { current } = await start({ load: () => Promise.reject(new Error('offline')), save: fail });

    act(() => current().setTheme(Theme.Light));
    await screen.findByText('Not saved to your account');

    expect(unsaved()).toBe(marks(userKey, 'theme'));
  });

  it.each([
    '{"broken",font',
    'theme',
    'null',
    '["theme"]',
    marks(userKey, 'font'),
    JSON.stringify({ user: userKey, fields: 'theme' }),
  ])('ignores unsaved marks it does not understand: %s', async (content) => {
    window.localStorage.setItem(unsavedPreferencesStorageKey, content);

    const { saves } = await start({ load: () => Promise.resolve(saved('LIGHT', 'de')) });

    expect(await screen.findByText('light de')).toBeInTheDocument();
    expect(saves).toEqual([]);
  });

  describe('measurement system', () => {
    it('takes over the saved one and caches it', async () => {
      const { saves, current } = await start({ load: () => Promise.resolve(saved('LIGHT', 'en', null, 'METRIC')) });
      await screen.findByText('light en');

      expect(current().measurementSystem).toBe(MeasurementSystem.Metric);
      expect(window.localStorage.getItem(measurementSystemKey)).toBe('metric');
      expect(saves).toEqual([]);
    });

    it('drops the cached one of another user and sends nothing when none is saved', async () => {
      window.localStorage.setItem(measurementSystemKey, 'metric');
      const { saves, current } = await start({ load: () => Promise.resolve(saved('LIGHT', 'en')) });
      await screen.findByText('light en');

      expect(current().measurementSystem).toBeNull();
      expect(window.localStorage.getItem(measurementSystemKey)).toBeNull();
      expect(saves).toEqual([]);
    });

    it('keeps a value it does not know', async () => {
      window.localStorage.setItem(measurementSystemKey, 'metric');
      const { saves, current } = await start({ load: () => Promise.resolve(saved('LIGHT', 'en', null, 'NAUTICAL')) });
      await screen.findByText('light en');

      expect(current().measurementSystem).toBe(MeasurementSystem.Metric);
      expect(saves).toEqual([]);
    });

    it('keeps a change that was not saved and sends it again at the next start', async () => {
      const first = await start({ load: () => Promise.resolve(saved('DARK', 'en')), save: fail });
      act(() => first.current().setMeasurementSystem(MeasurementSystem.Metric));
      await screen.findByText('Not saved to your account');
      expect(unsaved()).toBe(marks(userKey, 'measurementSystem'));
      first.unmount();

      const { saves, current } = await start({ load: () => Promise.resolve(saved('DARK', 'en')) });

      await waitFor(() => expect(saves).toEqual([{ measurementSystem: 'METRIC' }]));
      expect(current().measurementSystem).toBe(MeasurementSystem.Metric);
      await waitFor(() => expect(unsaved()).toBeNull());
    });
  });

  describe('paper size', () => {
    it('takes over the saved one and caches it', async () => {
      const { saves, current } = await start({
        load: () => Promise.resolve(saved('LIGHT', 'en', null, null, 'LETTER')),
      });
      await screen.findByText('light en');

      expect(current().paperFormat).toBe(PaperFormat.Letter);
      expect(window.localStorage.getItem(paperFormatKey)).toBe('letter');
      expect(saves).toEqual([]);
    });

    it('drops the cached one of another user and sends nothing when none is saved', async () => {
      window.localStorage.setItem(paperFormatKey, 'letter');
      const { saves, current } = await start({ load: () => Promise.resolve(saved('LIGHT', 'en')) });
      await screen.findByText('light en');

      expect(current().paperFormat).toBeNull();
      expect(window.localStorage.getItem(paperFormatKey)).toBeNull();
      expect(saves).toEqual([]);
    });

    it('keeps a value it does not know', async () => {
      window.localStorage.setItem(paperFormatKey, 'letter');
      const { saves, current } = await start({
        load: () => Promise.resolve(saved('LIGHT', 'en', null, null, 'A5')),
      });
      await screen.findByText('light en');

      expect(current().paperFormat).toBe(PaperFormat.Letter);
      expect(saves).toEqual([]);
    });

    it('keeps a change that was not saved and sends it again at the next start', async () => {
      const first = await start({ load: () => Promise.resolve(saved('DARK', 'en')), save: fail });
      act(() => first.current().setPaperFormat(PaperFormat.Letter));
      await screen.findByText('Not saved to your account');
      expect(unsaved()).toBe(marks(userKey, 'paperFormat'));
      first.unmount();

      const { saves, current } = await start({ load: () => Promise.resolve(saved('DARK', 'en')) });

      await waitFor(() => expect(saves).toEqual([{ paperFormat: 'LETTER' }]));
      expect(current().paperFormat).toBe(PaperFormat.Letter);
      await waitFor(() => expect(unsaved()).toBeNull());
    });
  });

  describe('hint about the Studio', () => {
    it('is hidden until the saved values are known', async () => {
      const answer = deferred<unknown>();
      const { current } = await start({ load: () => answer.promise });
      expect(current().isStudioHintVisible).toBe(false);

      await act(async () => answer.resolve(saved('DARK', 'en')));

      await waitFor(() => expect(current().isStudioHintVisible).toBe(true));
    });

    it('stays hidden when loading fails', async () => {
      const { current } = await start({ load: () => Promise.reject(new Error('offline')) });
      await act(() => new Promise((resolve) => setTimeout(resolve)));

      expect(current().isStudioHintVisible).toBe(false);
    });

    it('stays hidden and is cached when it was dismissed elsewhere', async () => {
      const { saves, current } = await start({ load: () => Promise.resolve(saved('LIGHT', 'en', true)) });
      await screen.findByText('light en');

      expect(current().isStudioHintVisible).toBe(false);
      expect(window.localStorage.getItem(studioHintKey)).toBe('true');
      expect(saves).toEqual([]);
    });

    it('is dismissed once, here and in the account', async () => {
      const { saves, current } = await start({ load: () => Promise.resolve(saved('DARK', 'en')) });
      await waitFor(() => expect(current().isStudioHintVisible).toBe(true));

      act(() => current().dismissStudioHint());
      act(() => current().dismissStudioHint());

      expect(current().isStudioHintVisible).toBe(false);
      expect(window.localStorage.getItem(studioHintKey)).toBe('true');
      await waitFor(() => expect(saves).toEqual([{ studioHintDismissed: true }]));
    });

    it('is saved once when it is dismissed while the saved values load', async () => {
      const answer = deferred<unknown>();
      const { saves, current } = await start({ load: () => answer.promise });

      act(() => current().dismissStudioHint());
      await act(async () => answer.resolve(saved('LIGHT', 'en')));
      await screen.findByText('light en');

      expect(current().isStudioHintVisible).toBe(false);
      expect(saves).toEqual([{ studioHintDismissed: true }]);
    });

    it('stays dismissed without a toast when saving fails, and is sent again at the next start', async () => {
      const first = await start({ load: () => Promise.resolve(saved('DARK', 'en')), save: fail });
      await waitFor(() => expect(first.current().isStudioHintVisible).toBe(true));
      act(() => first.current().dismissStudioHint());
      await act(() => new Promise((resolve) => setTimeout(resolve)));
      expect(toast).not.toHaveBeenCalled();
      first.unmount();

      const { saves, current } = await start({ load: () => Promise.resolve(saved('DARK', 'en')) });

      await waitFor(() => expect(saves).toEqual([{ studioHintDismissed: true }]));
      expect(current().isStudioHintVisible).toBe(false);
    });
  });
});
