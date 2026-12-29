import '../../../packages/shared/src/test/setup';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode, useEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { LocaleProvider, PlatformProvider, UnsavedInputProvider, useUnsavedInput } from '@lorewyrm/shared';

import { webCatalogs } from '../locales/web-catalogs';
import { createWebPlatform } from '../platform/create-web-platform';
import type { AppInstallation } from '../service-worker/app-installation';
import { InstallState } from '../service-worker/app-installation';
import type { AppUpdates, AppUpdatesState } from '../service-worker/app-updates';
import { AppSettings } from './app-settings';
import { AppInstallationContext, AppUpdatesContext } from './app-stores-context';
import { UpdateNotice } from './update-notice';

function stores(state: Partial<AppUpdatesState>, installState = InstallState.ByHand) {
  const snapshot = { isSupported: true, isReady: false, isReloading: false, ...state };
  const updates = { subscribe: () => () => {}, snapshot: () => snapshot, reload: vi.fn() };
  const installation = { subscribe: () => () => {}, snapshot: () => installState, prompt: vi.fn() };
  return { updates, installation };
}

function UnsavedEditor() {
  const unsavedInput = useUnsavedInput();
  useEffect(() => unsavedInput?.announce(), [unsavedInput]);
  return null;
}

function show({ updates, installation }: ReturnType<typeof stores>, children: ReactNode) {
  render(
    <AppUpdatesContext value={updates as unknown as AppUpdates}>
      <AppInstallationContext value={installation as unknown as AppInstallation}>
        <PlatformProvider platform={createWebPlatform(window)}>
          <LocaleProvider appCatalogs={webCatalogs}>
            <UnsavedInputProvider>{children}</UnsavedInputProvider>
          </LocaleProvider>
        </PlatformProvider>
      </AppInstallationContext>
    </AppUpdatesContext>,
  );
}

describe('the notice of a new version', () => {
  it('shows nothing while there is none', () => {
    show(stores({}), <UpdateNotice />);

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('offers the reload', async () => {
    const app = stores({ isReady: true });
    show(app, <UpdateNotice />);
    expect(screen.getByRole('status').textContent).toBe('A new version of Lorewyrm is ready.');

    await userEvent.click(screen.getByRole('button', { name: 'Update' }));
    await userEvent.click(screen.getByRole('button', { name: 'Reload' }));

    expect(app.updates.reload).toHaveBeenCalledOnce();
  });

  it('does not reload over unsaved input', async () => {
    const app = stores({ isReady: true });
    show(
      app,
      <>
        <UnsavedEditor />
        <UpdateNotice />
      </>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Update' }));
    await userEvent.click(screen.getByRole('button', { name: 'Reload' }));

    expect(app.updates.reload).not.toHaveBeenCalled();
    expect(screen.getByText('There are unsaved changes. Save or discard them first.')).toBeDefined();
  });
});

describe('the settings of the app', () => {
  it('offers to install when the browser does', async () => {
    const app = stores({}, InstallState.Promptable);
    show(app, <AppSettings />);

    await userEvent.click(screen.getByRole('button', { name: 'Install' }));

    expect(app.installation.prompt).toHaveBeenCalledOnce();
    expect(screen.getByRole('status').textContent).toBe('Lorewyrm looks for a new version by itself.');
  });

  it('says that it is installed', () => {
    show(stores({}, InstallState.Installed), <AppSettings />);

    expect(screen.getByText('Lorewyrm is installed on this device.')).toBeDefined();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('says how to install by hand, and nothing about versions without a worker', () => {
    show(stores({ isSupported: false }), <AppSettings />);

    expect(screen.getByText(/This browser cannot install apps|Open the menu of the browser/)).toBeDefined();
    expect(screen.queryByText('Version')).toBeNull();
  });
});
