import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { campaignFixture, createFixtureApi, worldFixture } from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';

describe('WorldSettingsPage', () => {
  it('cannot delete a world that still has campaigns', async () => {
    renderApp({
      path: '/worlds/world-1/settings',
      fetchGraphQL: createFixtureApi({ worlds: [worldFixture()], campaigns: [campaignFixture()] }),
    });

    expect(await screen.findByRole('button', { name: 'Delete world' })).toBeDisabled();
    expect(screen.getByText('Move or delete its campaigns first.')).toBeInTheDocument();
  });

  it('shows setting notes only for an official setting', async () => {
    renderApp({
      path: '/worlds/world-1/settings',
      fetchGraphQL: createFixtureApi({
        worlds: [worldFixture({ kind: 'OFFICIAL_SETTING', name: 'Eberron', settingName: 'Eberron' })],
      }),
    });

    expect(await screen.findByRole('textbox', { name: /Setting notes/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete world' })).toBeEnabled();
  });
});
