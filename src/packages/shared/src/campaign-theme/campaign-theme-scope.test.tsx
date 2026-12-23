import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { type ThemeMode } from '@lorewyrm/plugin-api/theme';

import type { FetchGraphQL } from '../relay/create-relay-environment';
import { campaignFixture, createFixtureApi } from '../test/api-fixtures';
import { rulePluginFixture } from '../test/compendium-fixtures';
import { renderApp } from '../test/render-app';

const theme = {
  tokens: { accent: { dark: '#d13438', light: '#b3261e' }, 'accent-text': { dark: '#ff9592', light: '#a31f18' } },
  headingFont: 'serif',
};
const rulePlugin = { ...rulePluginFixture, theme: JSON.stringify(theme) };
const themed = campaignFixture({ rulePlugin });
const neutral = campaignFixture({ id: 'campaign-2', name: 'Second Campaign' });

const scope = () => document.querySelector('[data-theme-scope]');
const accent = () => getComputedStyle(scope()!).getPropertyValue('--accent');

describe('CampaignThemeScope', () => {
  it.each<[ThemeMode, string]>([
    ['dark', '#d13438'],
    ['light', '#b3261e'],
  ])('colours a campaign in %s mode', async (mode, color) => {
    window.localStorage.setItem('dm-tool-theme', mode);
    renderApp({ path: '/campaigns/campaign-1', fetchGraphQL: createFixtureApi({ campaigns: [themed] }) });

    const heading = await screen.findByRole('heading', { level: 1, name: 'The Sunken Crown' });
    await waitFor(() => expect(scope()).toContainElement(heading));
    expect(accent()).toBe(color);
  });

  it.each<ThemeMode>(['dark', 'light'])(
    'keeps the surfaces of the app when a plugin sets a tint in %s mode',
    async (mode) => {
      window.localStorage.setItem('dm-tool-theme', mode);
      const tint = { dark: '#3a0f0f', light: '#efe0c2' };
      const tinted = { ...theme, tokens: { ...theme.tokens, 'surface-tint': tint } };
      const campaign = campaignFixture({ rulePlugin: { ...rulePlugin, theme: JSON.stringify(tinted) } });
      renderApp({ path: '/campaigns/campaign-1', fetchGraphQL: createFixtureApi({ campaigns: [campaign] }) });

      await waitFor(() => expect(scope()).toBeInTheDocument());
      expect(accent()).toBe(theme.tokens.accent[mode]);
      for (const token of ['--bg', '--surface', '--border', '--text']) {
        const value = (element: Element) => getComputedStyle(element).getPropertyValue(token);
        expect(value(scope()!), token).toBe(value(document.documentElement));
      }
    },
  );

  it('leaves the header and the context bar outside', async () => {
    renderApp({ path: '/campaigns/campaign-1', fetchGraphQL: createFixtureApi({ campaigns: [themed] }) });

    await waitFor(() => expect(scope()).toBeInTheDocument());
    expect(scope()).not.toContainElement(screen.getByRole('navigation', { name: 'Areas' }));
    expect(scope()).not.toContainElement(await screen.findByRole('navigation', { name: 'Campaign modes' }));
  });

  it.each([
    ['without a plugin', null],
    ['with a plugin without a theme', { ...rulePlugin, theme: null }],
    ['with an unreadable theme', { ...rulePlugin, theme: 'not json' }],
  ])('stays neutral %s', async (_name, plugin) => {
    const campaign = campaignFixture({ rulePlugin: plugin });
    renderApp({ path: '/campaigns/campaign-1', fetchGraphQL: createFixtureApi({ campaigns: [campaign] }) });

    await screen.findByRole('heading', { level: 1, name: 'The Sunken Crown' });
    expect(scope()).not.toBeInTheDocument();
  });

  it('shows the page when the theme cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const api = createFixtureApi({ campaigns: [themed] });
    const fetchGraphQL: FetchGraphQL = (request) =>
      request.query.includes('campaignThemeReaderQuery') ? Promise.reject(new Error('offline')) : api(request);
    renderApp({ path: '/campaigns/campaign-1/members', fetchGraphQL });

    expect(await screen.findByRole('heading', { level: 1, name: 'Members' })).toBeInTheDocument();
    expect(scope()).not.toBeInTheDocument();
  });

  it('drops the colours when another campaign or the list opens', async () => {
    const user = userEvent.setup();
    const { router } = renderApp({
      path: '/campaigns/campaign-1',
      fetchGraphQL: createFixtureApi({ campaigns: [themed, neutral] }),
    });
    await waitFor(() => expect(scope()).toBeInTheDocument());

    await router.navigate('/campaigns/campaign-2');
    expect(await screen.findByRole('heading', { level: 1, name: 'Second Campaign' })).toBeInTheDocument();
    expect(scope()).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Campaigns' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Campaigns' })).toBeInTheDocument();
    expect(scope()).not.toBeInTheDocument();
  });
});
