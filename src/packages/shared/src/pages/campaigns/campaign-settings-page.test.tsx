import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations, replaceMarkdownEditorText } from '@lorewyrm/design-system/testing';

import { campaignFixture, createFixtureApi } from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';

describe('CampaignSettingsPage', () => {
  it('deletes at once and restores on undo', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn((name: string) => {
      if (name === 'useDeleteCampaignMutation') {
        return { deleteCampaign: { id: 'campaign-1', errors: null } };
      }

      if (name === 'useRestoreCampaignMutation') {
        return { restoreCampaign: { campaign: campaignFixture(), errors: null } };
      }

      return undefined;
    });
    const { router } = renderApp({
      path: '/campaigns/campaign-1/settings',
      fetchGraphQL: createFixtureApi({ campaigns: [campaignFixture()], onMutation }),
    });

    await user.click(await screen.findByRole('button', { name: 'Delete campaign' }));

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/campaigns'));
    expect(onMutation).toHaveBeenCalledWith('useDeleteCampaignMutation', { id: 'campaign-1' });

    const undo = await screen.findByRole('button', { name: 'Undo' });
    await waitFor(() => expect(getComputedStyle(undo).pointerEvents).not.toBe('none'));
    await user.click(undo);

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-1'));
    expect(onMutation).toHaveBeenCalledWith('useRestoreCampaignMutation', { id: 'campaign-1' });
  });

  it('explains the delete action in the danger zone', async () => {
    renderApp({
      path: '/campaigns/campaign-1/settings',
      fetchGraphQL: createFixtureApi({ campaigns: [campaignFixture()] }),
    });

    const dangerZone = await screen.findByRole('region', { name: 'Danger zone' });
    expect(dangerZone).toHaveTextContent('Delete this campaign');
    expect(dangerZone).toHaveTextContent('Removes the campaign. You can undo it right after.');
  });

  it('shows not found to a player', async () => {
    renderApp({
      path: '/campaigns/campaign-1/settings',
      fetchGraphQL: createFixtureApi({ campaigns: [campaignFixture({ viewerCanEdit: false, viewerRole: 'PLAYER' })] }),
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'Not found' })).toBeInTheDocument();
  });

  it('saves the pitch as Markdown', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn(() => ({ updateCampaignBasics: { campaign: campaignFixture(), errors: null } }));
    renderApp({
      path: '/campaigns/campaign-1/settings',
      fetchGraphQL: createFixtureApi({ campaigns: [campaignFixture()], onMutation }),
    });

    replaceMarkdownEditorText(
      await screen.findByRole('textbox', { name: /Pitch/ }),
      '## Hook\n\n- **Drowned** kingdom',
    );
    await user.click(screen.getByRole('button', { name: 'Save basics' }));

    await vi.waitFor(() =>
      expect(onMutation).toHaveBeenCalledWith('useUpdateCampaignBasicsMutation', {
        input: expect.objectContaining({ pitch: '## Hook\n\n- **Drowned** kingdom' }) as unknown,
      }),
    );
  });

  it('blocks saving a pitch that is too long', async () => {
    renderApp({
      path: '/campaigns/campaign-1/settings',
      fetchGraphQL: createFixtureApi({ campaigns: [campaignFixture()] }),
    });

    const pitch = await screen.findByRole('textbox', { name: /Pitch/ });
    replaceMarkdownEditorText(pitch, 'a'.repeat(2001));

    expect(pitch).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('The pitch can have at most 2000 characters.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save basics' })).toBeDisabled();
  });

  it('saves the rhythm', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn(() => ({ changeCampaignRhythm: { campaign: campaignFixture(), errors: null } }));
    renderApp({
      path: '/campaigns/campaign-1/settings',
      fetchGraphQL: createFixtureApi({ campaigns: [campaignFixture()], onMutation }),
    });

    await user.click(await screen.findByRole('radio', { name: 'Weekly' }));
    await user.click(screen.getByRole('button', { name: 'Save rhythm' }));

    await vi.waitFor(() =>
      expect(onMutation).toHaveBeenCalledWith('useChangeCampaignRhythmMutation', {
        id: 'campaign-1',
        rhythm: { kind: 'WEEKLY', slots: [{ day: 'FRIDAY', time: '19:00:00', weeks: [] }] },
      }),
    );
  });

  it('keeps a changed section in a refresh and updates the others', async () => {
    const user = userEvent.setup();
    const campaign = campaignFixture();
    renderApp({ path: '/campaigns/campaign-1/settings', fetchGraphQL: createFixtureApi({ campaigns: [campaign] }) });
    const partyName = await screen.findByRole('textbox', { name: /^Party name/ });
    await user.clear(partyName);
    await user.type(partyName, 'My party');
    campaign.name = 'Changed by someone else';
    campaign.party = { ...campaign.party, name: 'Their party' };

    await user.click(screen.getByRole('button', { name: 'Refresh' }));

    await waitFor(() => expect(screen.getByDisplayValue('Changed by someone else')).toBeInTheDocument());
    expect(partyName).toHaveValue('My party');
  });
});

describe('Rule options of a campaign', () => {
  const settingsPath = '/campaigns/campaign-1/settings';

  function setUp(plugin: 'reed-ferry' | 'mausritter', ruleOptions: { optionId: string; isEnabled: boolean }[] = []) {
    const campaign = campaignFixture({ rulePlugin: rulePluginFixture(testBundle(plugin)), ruleOptions });
    const onMutation = vi.fn((_name: string, variables: Record<string, unknown>) => {
      const { options } = variables.input as { options: typeof ruleOptions };
      return {
        changeCampaignRuleOptions: { campaign: { ...campaign, ruleOptions: options }, errors: null },
      };
    });
    renderApp({
      path: settingsPath,
      createPluginHost: () => createTestPluginHost([]),
      fetchGraphQL: createFixtureApi({ campaigns: [campaign], onMutation }),
    });
    return { user: userEvent.setup(), onMutation };
  }

  it('shows the defaults of the plugin and saves only what was changed', async () => {
    const { user, onMutation } = setUp('reed-ferry');

    const rare = await screen.findByRole('switch', { name: 'Allow rare tongues' });
    expect(rare).not.toBeChecked();
    expect(rare).toHaveAccessibleDescription('Players may choose the rare tongues of the delta.');
    expect(screen.getByRole('switch', { name: 'Teach river lore' })).toBeChecked();
    const save = screen.getByRole('button', { name: 'Save rule options' });
    expect(save).toBeDisabled();
    await expectNoAxeViolations(document.body);

    rare.focus();
    await user.keyboard(' ');
    await user.click(save);

    await vi.waitFor(() =>
      expect(onMutation).toHaveBeenCalledWith('useChangeCampaignRuleOptionsMutation', {
        input: { id: 'campaign-1', options: [{ optionId: 'rare-tongues', isEnabled: true }] },
      }),
    );
  });

  it('shows what the game master has set', async () => {
    setUp('reed-ferry', [{ optionId: 'river-lore', isEnabled: false }]);

    expect(await screen.findByRole('switch', { name: 'Teach river lore' })).not.toBeChecked();
  });

  it('has no section for a rule system without rule options', async () => {
    setUp('mausritter');

    await screen.findByRole('region', { name: 'Danger zone' });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.queryByRole('region', { name: 'Rule options' })).not.toBeInTheDocument();
  });
});
