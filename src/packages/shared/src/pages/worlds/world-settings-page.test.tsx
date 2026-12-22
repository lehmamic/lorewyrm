import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { replaceMarkdownEditorText } from '@lorewyrm/design-system/testing';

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

  it('explains the delete action in the danger zone of a world without campaigns', async () => {
    renderApp({ path: '/worlds/world-1/settings', fetchGraphQL: createFixtureApi({ worlds: [worldFixture()] }) });

    const dangerZone = await screen.findByRole('region', { name: 'Danger zone' });
    expect(dangerZone).toHaveTextContent('Delete this world');
    expect(dangerZone).toHaveTextContent('Removes the world. You can undo it right after.');
    expect(screen.getByRole('button', { name: 'Delete world' })).toBeEnabled();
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

  it('saves description and setting notes as Markdown', async () => {
    const user = userEvent.setup();
    const world = worldFixture({ kind: 'OFFICIAL_SETTING', name: 'Eberron', settingName: 'Eberron' });
    const onMutation = vi.fn(() => ({ updateWorld: { world, errors: null } }));
    renderApp({ path: '/worlds/world-1/settings', fetchGraphQL: createFixtureApi({ worlds: [world], onMutation }) });

    replaceMarkdownEditorText(
      await screen.findByRole('textbox', { name: /^Description/ }),
      '# Khorvaire\n\n*Last war*',
    );
    replaceMarkdownEditorText(screen.getByRole('textbox', { name: /Setting notes/ }), '- No dragonmarks');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await vi.waitFor(() =>
      expect(onMutation).toHaveBeenCalledWith('useUpdateWorldMutation', {
        id: 'world-1',
        name: 'Eberron',
        description: '# Khorvaire\n\n*Last war*',
        settingNotes: '- No dragonmarks',
      }),
    );
  });

  it('keeps changed input in a refresh and shows new values in a form without changes', async () => {
    const user = userEvent.setup();
    const world = worldFixture({ name: 'Aerthos' });
    renderApp({ path: '/worlds/world-1/settings', fetchGraphQL: createFixtureApi({ worlds: [world] }) });
    const name = await screen.findByRole('textbox', { name: /^Name/ });

    world.name = 'Changed by someone else';
    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(name).toHaveValue('Changed by someone else'));

    await user.clear(name);
    await user.type(name, 'My draft');
    world.name = 'Changed again';
    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByRole('heading', { level: 1, name: /Changed again/ })).toBeInTheDocument();

    expect(screen.getByRole('textbox', { name: /^Name/ })).toBe(name);
    expect(name).toHaveValue('My draft');
  });
});
