import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { replaceMarkdownEditorText } from '@lorewyrm/design-system/testing';

import { campaignFixture, createFixtureApi } from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';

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
