import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { campaignFixture, createFixtureApi, worldFixture } from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';
import { createUnsavedInputProbe } from '../../test/unsaved-input-probe';

describe('NewCampaignPage', () => {
  it('walks through world, basics, party and rhythm and creates the campaign', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn((name: string) =>
      name === 'useCreateCampaignMutation'
        ? { createCampaign: { campaign: campaignFixture({ id: 'campaign-9' }), errors: null } }
        : undefined,
    );
    const { router } = renderApp({
      path: '/campaigns/new',
      fetchGraphQL: createFixtureApi({ worlds: [worldFixture()], onMutation }),
    });

    const next = await screen.findByRole('button', { name: 'Next' });
    expect(next).toBeDisabled();
    expect(screen.getByText('Choose a world or fill in the new one.')).toBeInTheDocument();

    await user.click(screen.getByRole('combobox', { name: /World/ }));
    await user.click(await screen.findByRole('option', { name: 'Aerthos' }));
    await user.click(next);

    expect(await screen.findByRole('heading', { level: 2, name: 'Basics' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

    await user.type(screen.getByRole('textbox', { name: /Name/ }), 'The Sunken Crown');
    await user.click(screen.getByRole('button', { name: 'Next' }));

    await user.type(await screen.findByRole('textbox', { name: 'Planned players' }), 'Aria');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await user.click(screen.getByRole('button', { name: 'Back' }));

    expect(screen.getByRole('textbox', { name: /Name/ })).toHaveValue('The Sunken Crown');

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Aria')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(await screen.findByRole('radio', { name: 'Weekly' }));
    await user.click(screen.getByRole('button', { name: 'Create campaign' }));

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-9'));
    expect(onMutation).toHaveBeenCalledWith(
      'useCreateCampaignMutation',
      expect.objectContaining({
        input: expect.objectContaining({
          worldId: 'world-1',
          newWorld: null,
          name: 'The Sunken Crown',
          ruleSystemId: 'dnd-2024',
          startLevel: 1,
          party: { name: null, plannedPlayers: ['Aria'] },
          rhythm: { kind: 'WEEKLY', slots: [{ day: 'FRIDAY', time: '19:00:00', weeks: [] }] },
        }),
      }),
    );
  });

  it('starts with a new world when there is none and with the basics for a preselected world', async () => {
    renderApp({ path: '/campaigns/new' });

    expect(await screen.findByRole('radio', { name: /New world/ })).toBeChecked();

    const user = userEvent.setup();
    await user.type(screen.getByRole('textbox', { name: /Name/ }), 'Aerthos');
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();
  });

  it('announces the draft on every step, but not a change of the step alone', async () => {
    const user = userEvent.setup();
    const { probe, hasUnsavedInput } = createUnsavedInputProbe();
    renderApp({
      path: '/campaigns/new?world=world-1',
      shellExtension: probe,
      fetchGraphQL: createFixtureApi({ worlds: [worldFixture()] }),
    });

    await user.click(await screen.findByRole('button', { name: 'Back' }));
    expect(screen.getByRole('heading', { level: 2, name: 'World' })).toBeInTheDocument();
    expect(hasUnsavedInput()).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.type(screen.getByRole('textbox', { name: /Name/ }), 'The Sunken Crown');
    expect(hasUnsavedInput()).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Party' })).toBeInTheDocument();
    expect(hasUnsavedInput()).toBe(true);
  });

  it('ignores an unknown world', async () => {
    renderApp({
      path: '/campaigns/new?world=nothing',
      fetchGraphQL: createFixtureApi({ worlds: [worldFixture()] }),
    });

    expect(await screen.findByRole('heading', { level: 2, name: 'World' })).toBeInTheDocument();
  });

  it('skips to the basics for a preselected world', async () => {
    const { container } = renderApp({
      path: '/campaigns/new?world=world-1',
      fetchGraphQL: createFixtureApi({ worlds: [worldFixture()] }),
    });

    expect(await screen.findByRole('heading', { level: 2, name: 'Basics' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});
