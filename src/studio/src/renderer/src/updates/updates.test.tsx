import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode, useEffect } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { ThemeProvider, Toaster } from '@lorewyrm/design-system';
import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import {
  AppCommandEffect,
  type AppCommands,
  AppCommandsProvider,
  Locale,
  LocaleProvider,
  PlatformProvider,
  UnsavedInputProvider,
  useAppCommands,
  useUnsavedInput,
} from '@lorewyrm/shared';

import type { StudioApi } from '../../../preload/studio-api';
import type { StudioUpdatesApi, UpdateBlocker, UpdateStatus, UpdateView } from '../../../preload/update-api';
import { createStudioPlatform } from '../platform/create-studio-platform';
import { UpdateCommands } from './update-commands';
import { UpdateNotice } from './update-notice';
import { UpdateSettings } from './update-settings';
import { UpdateStore } from './update-store';
import { UpdateStoreContext } from './update-store-context';

const platform = createStudioPlatform({} as StudioApi);
const ready: UpdateStatus = { state: 'ready', version: '1.1.0' };

const updateView = (changes: Partial<UpdateView> = {}): UpdateView => ({
  version: '1.0.0',
  isAvailable: true,
  isAutomatic: true,
  channel: 'stable',
  lastCheck: null,
  status: { state: 'idle' },
  ...changes,
});

type UnsavedInput = ReturnType<typeof useUnsavedInput>;

type ProbeProps = {
  isDirty: boolean;
  onCommands: (commands: AppCommands) => void;
  onUnsavedInput: (unsavedInput: UnsavedInput) => void;
};

function Probe({ isDirty, onCommands, onUnsavedInput }: ProbeProps) {
  const unsavedInput = useUnsavedInput();
  const commands = useAppCommands();
  useEffect(() => (isDirty ? unsavedInput?.announce() : undefined), [isDirty, unsavedInput]);
  useEffect(() => {
    onCommands(commands);
  }, [commands, onCommands]);
  useEffect(() => {
    onUnsavedInput(unsavedInput);
  }, [unsavedInput, onUnsavedInput]);
  return null;
}

async function renderUpdates(element: ReactNode, view: UpdateView, { isDirty = false } = {}) {
  let emit = (_view: UpdateView) => undefined as void;
  let commands!: AppCommands;
  let unsavedInput: UnsavedInput = null;
  const answer = () => Promise.resolve(view);
  const api = {
    view: vi.fn(answer),
    check: vi.fn(answer),
    download: vi.fn(answer),
    prepareInstall: vi.fn((): Promise<UpdateBlocker | null> => Promise.resolve(null)),
    install: vi.fn((): Promise<UpdateBlocker | null> => Promise.resolve(null)),
    setAutomatic: vi.fn((isAutomatic: boolean) => Promise.resolve({ ...view, isAutomatic })),
    setChannel: vi.fn((channel: UpdateView['channel']) => Promise.resolve({ ...view, channel })),
    onChange: (listener: (next: UpdateView) => void) => {
      emit = listener;
      return () => undefined;
    },
  } satisfies StudioUpdatesApi;
  const page = (
    <AppCommandsProvider>
      <UnsavedInputProvider>
        <UpdateCommands />
        <Probe
          isDirty={isDirty}
          onCommands={(current) => (commands = current)}
          onUnsavedInput={(current) => (unsavedInput = current)}
        />
        <main>{element}</main>
      </UnsavedInputProvider>
    </AppCommandsProvider>
  );
  const router = createMemoryRouter([{ path: '*', element: page }]);
  const result = render(
    <PlatformProvider platform={platform}>
      <ThemeProvider>
        <LocaleProvider initial={Locale.English}>
          <UpdateStoreContext value={new UpdateStore(api)}>
            <RouterProvider router={router} />
          </UpdateStoreContext>
          <Toaster regionLabel="Notifications" closeLabel="Dismiss" />
        </LocaleProvider>
      </ThemeProvider>
    </PlatformProvider>,
  );
  await waitFor(() => expect(api.view).toHaveBeenCalled());
  await act(async () => undefined);
  return {
    ...result,
    api,
    router,
    user: userEvent.setup(),
    emit: (next: UpdateView) => act(() => emit(next)),
    announceInput: () => void unsavedInput?.announce(),
    command: (id: string) => commands.list().find((candidate) => candidate.id === id),
    run: (id: string) => act(() => commands.execute(id, {}, 'person' as never)),
  };
}

const status = () => within(screen.getByRole('main')).getByRole('status');
const install = () => screen.getByRole('button', { name: 'Restart and update' });

describe('UpdateSettings', () => {
  it('shows the version and the last check, and checks by hand', async () => {
    const view = updateView({ lastCheck: '2026-12-01T10:00:00Z' });
    const { api, user, container } = await renderUpdates(<UpdateSettings />, view);

    expect(screen.getByText('Version 1.0.0')).toBeInTheDocument();
    expect(screen.getByText(/Last check: .*2026/)).toBeInTheDocument();
    await expectNoAxeViolations(container);
    await user.click(screen.getByRole('button', { name: 'Check for updates' }));
    expect(api.check).toHaveBeenCalledOnce();
  });

  it.each<[UpdateStatus, string]>([
    [{ state: 'checking' }, 'Looking for updates…'],
    [{ state: 'none' }, 'You have the newest version.'],
    [{ state: 'available', version: '1.1.0' }, 'Version 1.1.0 is available.'],
    [{ state: 'downloading', version: '1.1.0', percent: 40 }, 'Version 1.1.0 is being downloaded.'],
    [ready, 'Version 1.1.0 is ready to install.'],
  ])('announces the status %o', async (current, text) => {
    const { container } = await renderUpdates(<UpdateSettings />, updateView({ status: current }));

    expect(status()).toHaveTextContent(text);
    await expectNoAxeViolations(container);
  });

  it('downloads on a click and shows the progress', async () => {
    const view = updateView({ isAutomatic: false, status: { state: 'available', version: '1.1.0' } });
    const { api, user, emit } = await renderUpdates(<UpdateSettings />, view);

    await user.click(screen.getByRole('button', { name: 'Download' }));
    expect(api.download).toHaveBeenCalledOnce();
    emit({ ...view, status: { state: 'downloading', version: '1.1.0', percent: 40 } });

    expect(screen.getByRole('progressbar', { name: 'Download of the update' })).toHaveAttribute('aria-valuenow', '40');
    expect(screen.queryByRole('button', { name: 'Download' })).not.toBeInTheDocument();
  });

  it.each([
    ['check-failed', /search for updates did not work/],
    ['download-failed', /download did not work/],
    ['install-failed', /could not be installed/],
  ] as const)('explains %s and offers another check', async (error, text) => {
    const { container } = await renderUpdates(<UpdateSettings />, updateView({ status: { state: 'error', error } }));

    expect(screen.getByRole('alert')).toHaveTextContent(text);
    expect(screen.getByRole('button', { name: 'Check for updates' })).toBeEnabled();
    await expectNoAxeViolations(container);
  });

  it('switches automatic updates and the channel', async () => {
    const { api, user } = await renderUpdates(<UpdateSettings />, updateView());

    await user.click(screen.getByRole('switch', { name: 'Automatic updates' }));
    expect(api.setAutomatic).toHaveBeenCalledExactlyOnceWith(false);
    expect(screen.getByRole('switch', { name: 'Automatic updates' })).not.toBeChecked();

    await user.click(screen.getByRole('combobox', { name: 'Channel' }));
    await user.click(screen.getByRole('option', { name: 'Test versions' }));
    expect(api.setChannel).toHaveBeenCalledExactlyOnceWith('test');
  });

  it('keeps the setting and says so when it could not be saved', async () => {
    const { api, user } = await renderUpdates(<UpdateSettings />, updateView());
    api.setAutomatic.mockRejectedValueOnce(new Error('disk full'));

    await user.click(screen.getByRole('switch', { name: 'Automatic updates' }));

    expect(await screen.findByText('The settings could not be saved')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Automatic updates' })).toBeChecked();
  });

  it('says when this app does not update itself', async () => {
    const { container, command } = await renderUpdates(<UpdateSettings />, updateView({ isAvailable: false }));

    expect(screen.getByText('Only the installed app for macOS updates itself.')).toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(command('updates.check')?.isAvailable).toBe(false);
    await expectNoAxeViolations(container);
  });
});

describe('UpdateNotice', () => {
  it('appears and is announced when an update is ready', async () => {
    const { emit, user, api, baseElement } = await renderUpdates(<UpdateNotice />, updateView());
    expect(status()).toBeEmptyDOMElement();
    expect(screen.queryByRole('button', { name: 'Update' })).not.toBeInTheDocument();

    emit(updateView({ status: ready }));
    expect(status()).toHaveTextContent('Version 1.1.0 is ready to install.');
    await user.click(screen.getByRole('button', { name: 'Update' }));
    expect(screen.getByRole('dialog', { name: 'Version 1.1.0 is ready' })).toBeInTheDocument();
    await expectNoAxeViolations(baseElement);

    await user.click(install());
    expect(api.install).toHaveBeenCalledOnce();
    expect(api.prepareInstall).toHaveBeenCalledBefore(api.install);
    expect(install()).toHaveAttribute('aria-busy', 'true');
    emit(updateView({ status: { state: 'error', error: 'install-failed' } }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('refuses the restart while there is unsaved input', async () => {
    const view = updateView({ status: ready });
    const { api, user, baseElement } = await renderUpdates(<UpdateNotice />, view, { isDirty: true });
    await user.click(screen.getByRole('button', { name: 'Update' }));
    await user.click(install());

    expect(await screen.findByRole('alert')).toHaveTextContent('There are unsaved changes.');
    expect(api.prepareInstall).not.toHaveBeenCalled();
    expect(api.install).not.toHaveBeenCalled();
    await expectNoAxeViolations(baseElement);
  });

  it('refuses the restart when input appears while it waits for saves', async () => {
    const { api, user, announceInput } = await renderUpdates(<UpdateNotice />, updateView({ status: ready }));
    let finishSaves = (_blocker: null) => undefined as void;
    api.prepareInstall.mockReturnValueOnce(new Promise((resolve) => (finishSaves = resolve)));
    await user.click(screen.getByRole('button', { name: 'Update' }));
    await user.click(install());
    expect(install()).toHaveAttribute('aria-busy', 'true');

    announceInput();
    finishSaves(null);

    expect(await screen.findByRole('alert')).toHaveTextContent('There are unsaved changes.');
    expect(api.install).not.toHaveBeenCalled();
    expect(install()).not.toHaveAttribute('aria-busy', 'true');
  });

  it.each([
    ['agent-busy', 'An agent is still working.'],
    ['save-pending', 'A change is still being saved.'],
  ] as const)('does not restart when the preparation answers %s', async (blocker, text) => {
    const { api, user } = await renderUpdates(<UpdateNotice />, updateView({ status: ready }));
    api.prepareInstall.mockResolvedValueOnce(blocker);
    await user.click(screen.getByRole('button', { name: 'Update' }));
    await user.click(install());

    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expect(api.install).not.toHaveBeenCalled();
    expect(install()).not.toHaveAttribute('aria-busy', 'true');
  });

  it('refuses the restart when an agent starts in the last moment and tries again', async () => {
    const { api, user } = await renderUpdates(<UpdateNotice />, updateView({ status: ready }));
    api.install.mockResolvedValueOnce('agent-busy');
    await user.click(screen.getByRole('button', { name: 'Update' }));
    await user.click(install());

    expect(await screen.findByRole('alert')).toHaveTextContent('An agent is still working.');
    await user.click(install());
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(api.install).toHaveBeenCalledTimes(2);
  });
});

describe('UpdateCommands', () => {
  it('opens the settings and checks', async () => {
    const { api, run, router, command } = await renderUpdates(null, updateView());
    expect(command('updates.check')?.effect).toBe(AppCommandEffect.Show);
    expect(command('updates.install')?.isAvailable).toBe(false);

    await run('updates.check');

    expect(router.state.location.pathname).toBe('/settings/updates');
    expect(api.check).toHaveBeenCalledOnce();
  });

  it('keeps the restart for the person and says why it is refused', async () => {
    const { api, run, command } = await renderUpdates(null, updateView({ status: ready }), { isDirty: true });
    expect(command('updates.install')).toMatchObject({ isAvailable: true, effect: AppCommandEffect.Change });

    await run('updates.install');

    const toasts = screen.getByRole('region', { name: /Notifications/ });
    expect(await within(toasts).findByText(/There are unsaved changes/)).toBeInTheDocument();
    expect(api.install).not.toHaveBeenCalled();
  });
});
