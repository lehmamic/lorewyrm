import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import type { ClientUpdate } from '../platform/platform';
import { campaignFixture, characterFixture, createFixtureApi, statblockFixture } from '../test/api-fixtures';
import { renderApp } from '../test/render-app';
import { createTestPlatform } from '../test/test-platform';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../test/test-plugin-host';
import { PluginError } from './plugin-error';
import { PluginErrorKind } from './plugin-error-kind';
import type { PluginHost } from './plugin-host';

const campaignPath = '/campaigns/campaign-1';
const reloadHint = 'Reload the page to use this rule system';
const needsUpdate = { rulePlugin: null, rulePluginNeedsClientUpdate: true };

type Options = { rules?: Record<string, unknown>; clientUpdate?: ClientUpdate; host?: Partial<PluginHost> };

function setUp(path: string, { rules = needsUpdate, clientUpdate, host = {} }: Options = {}) {
  const platform = createTestPlatform();
  const app = renderApp({
    path: `${campaignPath}/${path}`,
    platform: { ...platform, clientUpdate: clientUpdate ?? platform.clientUpdate },
    createPluginHost: () => createTestPluginHost(host),
    fetchGraphQL: createFixtureApi({
      campaigns: [
        campaignFixture({
          ...rules,
          characters: [characterFixture({ name: 'Aria', ...rules })],
          statblocks: [statblockFixture()],
        }),
      ],
    }),
  });
  return { ...app, user: userEvent.setup() };
}

describe('Rules the client cannot run', () => {
  it('lets the user reload the web app', async () => {
    const reload = vi.fn();
    const { container, user } = setUp('statblocks', { clientUpdate: { reload } });

    expect(await screen.findByText(reloadHint)).toBeInTheDocument();
    expect(screen.queryByText('This rule system has no plugin')).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
    await user.click(screen.getByRole('button', { name: 'Reload page' }));

    expect(reload).toHaveBeenCalledOnce();
  });

  it('leads to the updates of the Studio', async () => {
    const { container } = setUp('statblocks', { clientUpdate: { settingsPath: '/settings/updates' } });

    expect(await screen.findByText('Update the Studio to use this rule system')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open updates' })).toHaveAttribute('href', '/settings/updates');
    await expectNoAxeViolations(container);
  });

  it('shows the hint when the plugin turns out to need another API', async () => {
    const load = () =>
      Promise.reject(new PluginError(PluginErrorKind.UnsupportedApi, 'dnd-2024', 'load', 'needs API 9.0'));
    setUp('statblocks', { rules: { rulePlugin: rulePluginFixture(testBundle('dnd-2024')) }, host: { load } });

    expect(await screen.findByText(reloadHint)).toBeInTheDocument();
  });

  it('still says when a rule system has no plugin', async () => {
    setUp('statblocks', { rules: { rulePlugin: null } });

    expect(await screen.findByText('This rule system has no plugin')).toBeInTheDocument();
    expect(screen.queryByText(reloadHint)).not.toBeInTheDocument();
  });

  it('keeps the list of characters and does not blame the rule system', async () => {
    setUp('characters');

    expect(await screen.findByText(reloadHint)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Aria' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create character' })).not.toBeInTheDocument();
  });

  it('replaces the workflow of a character', async () => {
    setUp('characters/character-1/workflow');

    expect(await screen.findByText(reloadHint)).toBeInTheDocument();
  });
});
